import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import GithubSlugger from 'github-slugger'
import { imageSize } from 'image-size'
import { visit } from 'unist-util-visit'

const rootDir = fileURLToPath(new URL('../../', import.meta.url))
const publicDir = path.join(rootDir, 'public')

const directiveRe = /^ {0,3}:::(NOTE|TIP|IMPORTANT|WARNING|CAUTION)(?:\[([^\]]*)\])?\s*$/i
const alertMarkerRe = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\[([^\]]*)\])?[ \t]*(?:\r?\n|$)/i
const githubRepoRe = /^::github\{repo=["']([\w.-]+\/[\w.-]+)["']\}$/

const ALERT_META = {
  note: {
    variant: 'info',
    label: '说明',
    iconPaths: [
      ['circle', { cx: '12', cy: '12', r: '10' }],
      ['path', { d: 'M12 16v-4' }],
      ['path', { d: 'M12 8h.01' }],
    ],
  },
  tip: {
    variant: 'success',
    label: '提示',
    iconPaths: [
      ['path', { d: 'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5' }],
      ['path', { d: 'M9 18h6' }],
      ['path', { d: 'M10 22h4' }],
    ],
  },
  important: {
    variant: 'info',
    label: '重要',
    iconPaths: [
      ['circle', { cx: '12', cy: '12', r: '10' }],
      ['line', { x1: '12', x2: '12', y1: '8', y2: '12' }],
      ['line', { x1: '12', x2: '12.01', y1: '16', y2: '16' }],
    ],
  },
  warning: {
    variant: 'warning',
    label: '警告',
    iconPaths: [
      ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
      ['path', { d: 'M12 9v4' }],
      ['path', { d: 'M12 17h.01' }],
    ],
  },
  caution: {
    variant: 'destructive',
    label: '注意',
    iconPaths: [
      ['path', { d: 'M12 16h.01' }],
      ['path', { d: 'M12 8v4' }],
      ['path', { d: 'M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z' }],
    ],
  },
}

function makeSvg(paths, className = '') {
  return {
    type: 'element',
    tagName: 'svg',
    properties: {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '2',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      className: className ? className.split(/\s+/) : undefined,
    },
    children: paths.map(([tagName, attrs]) => ({
      type: 'element',
      tagName,
      properties: { ...attrs },
      children: [],
    })),
  }
}

function textOfMdast(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value ?? ''
  return Array.isArray(node.children) ? node.children.map(textOfMdast).join('') : ''
}

function normalizeDirectives(tree, markdown) {
  if (!markdown.includes(':::')) return undefined
  const lines = markdown.split(/\r?\n/)
  let start
  let changed = false
  for (const block of tree.children) {
    if (block.type !== 'paragraph') continue
    for (const node of block.children ?? []) {
      if (node.type !== 'text' || !node.position || !node.value.includes(':::')) continue
      for (let i = node.position.start.line - 1; i < node.position.end.line; i++) {
        if (start === undefined) {
          if (directiveRe.test(lines[i])) start = i
        } else if (lines[i]?.trim() === ':::') {
          lines[start] = lines[start].replace(directiveRe, '\n> [!$1][$2]')
          for (let j = start + 1; j < i; j++) lines[j] = `> ${lines[j]}`
          lines[i] = ''
          start = undefined
          changed = true
        }
      }
    }
  }
  return changed ? lines.join('\n') : undefined
}

function markAlertBlockquote(quote) {
  const paragraph = quote.children?.[0]
  if (paragraph?.type !== 'paragraph') return
  const first = paragraph.children?.[0]
  if (first?.type !== 'text') return
  const match = alertMarkerRe.exec(first.value)
  if (!match) return
  quote.data = {
    hName: 'aside',
    hProperties: {
      'data-alert-kind': match[1].toLowerCase(),
      'data-alert-title': match[2] ?? '',
    },
  }
  first.value = first.value.slice(match[0].length)
  if (!first.value) {
    paragraph.children.shift()
    if (paragraph.children[0]?.type === 'break') paragraph.children.shift()
  }
  if (!paragraph.children.length) quote.children.shift()
}

// Use a regular function so `this.parse` is bound by unified/remark.
export function remarkArticle() {
  const parser = this
  return (input, file) => {
    const source = normalizeDirectives(input, String(file))
    const tree = source && typeof parser?.parse === 'function' ? parser.parse(source) : input
    const slugger = new GithubSlugger()
    const headings = []

    const walk = (parent) => {
      if (!Array.isArray(parent.children)) return
      for (let i = 0; i < parent.children.length; i++) {
        const node = parent.children[i]
        if (node.type === 'heading') headings.push(node)
        if (node.type === 'blockquote') markAlertBlockquote(node)
        if (
          node.type === 'paragraph' &&
          node.children?.length === 1 &&
          node.children[0].type === 'text'
        ) {
          const repo = githubRepoRe.exec(node.children[0].value.trim())?.[1]
          if (repo) {
            parent.children[i] = {
              type: 'paragraph',
              data: {
                hName: 'a',
                hProperties: {
                  'data-github-repo': repo,
                  href: `https://github.com/${repo}`,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
              },
              children: [{ type: 'text', value: repo }],
            }
            continue
          }
        }
        if (Array.isArray(node.children)) walk(node)
      }
    }

    walk(tree)
    const shift = headings.some((h) => h.depth === 1) ? 1 : 0
    for (const heading of headings) {
      const depth = Math.min(heading.depth + shift, 6)
      const text = textOfMdast(heading).trim()
      const id = slugger.slug(text) || slugger.slug('section')
      heading.data = { hName: `h${depth}`, hProperties: { id } }
    }
    return tree
  }
}

// Cache public file listing and image dimensions across the build.
let publicFilesCache
const imageSizeCache = new Map()

function getPublicFiles() {
  if (publicFilesCache) return publicFilesCache
  const entries = fs
    .readdirSync(publicDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `/${path.relative(publicDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`)
  publicFilesCache = new Set(entries)
  return publicFilesCache
}

export function resolvePublicImageMeta(url, fileLabel = 'markdown') {
  if (!url || typeof url !== 'string') {
    throw new Error(`${fileLabel}: Missing image source`)
  }
  if (/^https?:\/\//i.test(url)) {
    if (!URL.canParse(url)) throw new Error(`${fileLabel}: Invalid image URL: ${url}`)
    return null
  }
  const cleanUrl = decodeURIComponent(url.split(/[?#]/, 1)[0])
  if (!getPublicFiles().has(cleanUrl)) {
    throw new Error(`${fileLabel}: Invalid image or missing public file: ${url}`)
  }
  if (!/\.(?:png|jpe?g|webp|gif|avif)$/i.test(cleanUrl)) return null
  if (!imageSizeCache.has(cleanUrl)) {
    const filePath = path.join(publicDir, cleanUrl)
    const { width, height } = imageSize(fs.readFileSync(filePath))
    imageSizeCache.set(cleanUrl, { width, height, ratio: `${width} / ${height}` })
  }
  return imageSizeCache.get(cleanUrl)
}

function parseAllowlistedImgTags(rawValue) {
  const trimmed = rawValue.trim()
  if (!trimmed) return []
  const parts = trimmed.split(/(?<=>)\s*(?=<img\s)/i)
  if (!parts.every((tag) => /^<img\s+[^<>]*>$/i.test(tag))) {
    // Reject arbitrary raw HTML tags (security invariant from README.md).
    return null
  }
  return parts.map((tag) => {
    const attrs = Object.fromEntries(
      Array.from(
        tag.matchAll(/\s(src|alt|width)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi),
        ([, key, dbl, sgl, bare]) => [key.toLowerCase(), dbl ?? sgl ?? bare],
      ),
    )
    const properties = {
      src: attrs.src,
      alt: attrs.alt ?? '',
    }
    if (attrs.width && /^\d{1,4}$/.test(attrs.width)) {
      properties.width = Number(attrs.width)
    }
    return {
      type: 'element',
      tagName: 'img',
      properties,
      children: [],
    }
  })
}

function isExternalUrl(href, siteUrl) {
  if (!href || !/^(?:https?:)?\/\//i.test(href)) return false
  try {
    return new URL(href, siteUrl).origin !== new URL(siteUrl).origin
  } catch {
    return false
  }
}

export function createRehypeArticle(siteUrl) {
  return function rehypeArticle() {
    return (tree, file) => {
      const fileLabel = file?.path ? path.relative(rootDir, file.path) : 'markdown'

      // 1. Replace raw HTML nodes: keep allowlisted <img> tags only, drop arbitrary HTML.
      visit(tree, 'raw', (node, index, parent) => {
        if (!parent || typeof index !== 'number') return
        const imgs = parseAllowlistedImgTags(String(node.value ?? ''))
        if (imgs === null) {
          parent.children.splice(index, 1)
          return index
        }
        parent.children.splice(index, 1, ...imgs)
        return index + imgs.length
      })

      // 2. Validate & enrich <img> elements with intrinsic dimensions + aspect ratio.
      visit(tree, 'element', (node) => {
        if (node.tagName === 'img') {
          const src = typeof node.properties?.src === 'string' ? node.properties.src : ''
          const meta = resolvePublicImageMeta(src, fileLabel)
          node.properties = {
            ...node.properties,
            loading: node.properties?.loading ?? 'lazy',
            decoding: node.properties?.decoding ?? 'async',
          }
          if (meta) {
            const existingStyle = typeof node.properties.style === 'string' ? `${node.properties.style};` : ''
            node.properties.style = `${existingStyle}aspect-ratio: ${meta.ratio};`
            if (!node.properties.width && !node.properties.height) {
              node.properties.width = meta.width
              node.properties.height = meta.height
            }
          }
          return
        }

        // 3. External links open safely in a new tab.
        if (node.tagName === 'a') {
          const href = typeof node.properties?.href === 'string' ? node.properties.href : ''
          if (isExternalUrl(href, siteUrl)) {
            node.properties = {
              ...node.properties,
              target: '_blank',
              rel: 'noopener noreferrer',
            }
          }
        }
      })

      // 4. Upgrade GitHub repo links into static shadcn interactive cards.
      visit(tree, 'element', (node) => {
        if (node.tagName !== 'a' || !node.properties?.['data-github-repo']) return
        const repo = String(node.properties['data-github-repo'])
        delete node.properties['data-github-repo']
        node.properties.className = [
          'app-github-card',
          'app-interactive-card',
        ]
        node.children = [
          makeSvg(
            [
              ['path', { d: 'M10 2v8l3-3 3 3V2' }],
              ['path', { d: 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20' }],
            ],
            'size-5 shrink-0 text-muted-foreground',
          ),
          {
            type: 'element',
            tagName: 'span',
            properties: { className: ['min-w-0', 'flex-1', 'truncate', 'font-medium'] },
            children: [{ type: 'text', value: repo }],
          },
          makeSvg(
            [
              ['path', { d: 'M7 7h10v10' }],
              ['path', { d: 'M7 17 17 7' }],
            ],
            'size-4 shrink-0 text-muted-foreground',
          ),
        ]
      })

      // 5. Upgrade alert <aside> elements into semantic shadcn Alert markup.
      visit(tree, 'element', (node) => {
        if (node.tagName !== 'aside' || !node.properties?.['data-alert-kind']) return
        const kind = String(node.properties['data-alert-kind']).toLowerCase()
        const customTitle = String(node.properties['data-alert-title'] ?? '').trim()
        const meta = ALERT_META[kind] ?? ALERT_META.note
        delete node.properties['data-alert-kind']
        delete node.properties['data-alert-title']
        node.properties = {
          'data-slot': 'alert',
          'data-alert-variant': meta.variant,
          role: 'note',
          className: ['app-alert'],
        }
        const titleProps = { 'data-slot': 'alert-title' }
        if (!customTitle) titleProps['data-i18n'] = `markdown.${kind}`
        const originalChildren = node.children ?? []
        node.children = [
          makeSvg(meta.iconPaths, 'app-alert-icon'),
          {
            type: 'element',
            tagName: 'div',
            properties: titleProps,
            children: [{ type: 'text', value: customTitle || meta.label }],
          },
          {
            type: 'element',
            tagName: 'div',
            properties: { 'data-slot': 'alert-description' },
            children: originalChildren,
          },
        ]
      })

      // 6. Upgrade standalone 3-image paragraphs (donate QR codes) into bordered figure grid.
      visit(tree, 'element', (node, index, parent) => {
        if (node.tagName !== 'p' || !parent || typeof index !== 'number') return
        const meaningful = (node.children ?? []).filter(
          (child) => !(child.type === 'text' && !String(child.value ?? '').trim()),
        )
        if (
          meaningful.length === 3 &&
          meaningful.every((child) => child.type === 'element' && child.tagName === 'img')
        ) {
          parent.children[index] = {
            type: 'element',
            tagName: 'div',
            properties: { className: ['app-qr-grid'] },
            children: meaningful.map((img) => {
              const caption = String(img.properties?.alt ?? '')
              return {
                type: 'element',
                tagName: 'figure',
                properties: { className: ['app-qr-card'] },
                children: [
                  img,
                  {
                    type: 'element',
                    tagName: 'figcaption',
                    properties: { className: ['text-sm', 'font-medium', 'text-foreground'] },
                    children: [{ type: 'text', value: caption }],
                  },
                ],
              }
            }),
          }
        }
      })

      // 7. Wrap tables in responsive horizontal scroll wrapper.
      visit(tree, 'element', (node, index, parent) => {
        if (node.tagName !== 'table' || !parent || typeof index !== 'number') return
        if (parent.properties?.['data-slot'] === 'table-container') return
        parent.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { 'data-slot': 'table-container', className: ['app-table-wrap'] },
          children: [node],
        }
        return 'skip'
      })

      // 8. Wrap Shiki <pre> blocks in shadcn CodeBlock chrome with copy button.
      visit(tree, 'element', (node, index, parent) => {
        if (node.tagName !== 'pre' || !parent || typeof index !== 'number') return
        if (parent.properties?.['data-slot'] === 'code-block') return 'skip'
        const rawLang = typeof node.properties?.['data-language'] === 'string'
          ? node.properties['data-language']
          : ''
        const title = rawLang && rawLang !== 'plaintext' ? rawLang : 'text'
        node.properties = {
          ...node.properties,
          'data-slot': 'code-block-content',
          tabIndex: 0,
          dir: 'ltr',
        }
        parent.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { 'data-slot': 'code-block', className: ['app-code-block'] },
          children: [
            {
              type: 'element',
              tagName: 'div',
              properties: { 'data-slot': 'code-block-header' },
              children: [
                {
                  type: 'element',
                  tagName: 'div',
                  properties: { 'data-slot': 'code-block-title' },
                  children: [{ type: 'text', value: title }],
                },
                {
                  type: 'element',
                  tagName: 'button',
                  properties: {
                    type: 'button',
                    'data-code-copy': '',
                    'data-i18n-aria': 'markdown.copy',
                    'aria-label': '复制代码',
                    className: ['app-code-copy-btn'],
                  },
                  children: [
                    makeSvg(
                      [
                        ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }],
                        ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }],
                      ],
                      'app-copy-icon',
                    ),
                    makeSvg(
                      [['path', { d: 'M20 6 9 17l-5-5' }]],
                      'app-check-icon',
                    ),
                  ],
                },
              ],
            },
            node,
          ],
        }
        return 'skip'
      })
    }
  }
}
