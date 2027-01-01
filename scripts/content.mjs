import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { slug as slugify } from 'github-slugger'
import { imageSize } from 'image-size'
import { toString } from 'mdast-util-to-string'
import readingTime from 'reading-time'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { parse } from 'yaml'

const root = fileURLToPath(new URL('../', import.meta.url))
const content = path.join(root, 'src/content')
const output = path.join(root, 'src/generated')
const specPages = ['about', 'contact', 'friends', 'donate']
const markdownParser = unified().use(remarkParse).use(remarkGfm)

// The old archive has dates but no timestamps. Preserve its order for the two ties.
const archiveOrder = [
  'blog/add-welcome-overlay',
  'linuxdesktop/kde-hibernate',
  'linuxdesktop/grub-hibernate',
  'blog/add-friend-links',
  'linuxserver/sshkey',
  'linuxserver/swap',
]

function listFiles(directory) {
  return fs
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = path.relative(directory, path.join(entry.parentPath, entry.name))
      return file.split(path.sep).join('/')
    })
    .sort()
}

function readSource(file) {
  const source = fs.readFileSync(path.join(content, file), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const header = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(source)
  if (header?.index !== 0) {
    if (file.startsWith('posts/')) throw new Error('Missing or unclosed frontmatter')
    return { data: {}, markdown: source }
  }
  const data = parse(header[1]) ?? {}
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected a YAML mapping')
  if (data.draft !== undefined && typeof data.draft !== 'boolean') throw new Error('Invalid draft flag')
  return { data, markdown: source.slice(header[0].length) }
}

function postSlug(file, data) {
  const name = data.slug ?? file.slice('posts/'.length, -3).replace(/\/index$/i, '')
  if (typeof name !== 'string') throw new Error('Invalid slug')
  const segments = name.split('/').map((part) => slugify(part.trim()))
  if (segments.some((part) => !part)) throw new Error(`Invalid slug: ${name}`)
  return segments.join('/')
}

// Check both published and draft paths before scaffolding a new post.
export function hasPageSlug(slug) {
  if (specPages.includes(slug)) return true
  return listFiles(path.join(content, 'posts')).some(name => {
    if (!/\.md$/i.test(name)) return false
    const file = `posts/${name}`
    return postSlug(file, readSource(file).data) === slug
  })
}

function date(value, key) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`Invalid ${key}; expected YYYY-MM-DD`)
  }
  return value
}

function checkImage(url, assets) {
  if (!url) throw new Error('Missing image source')
  if (/^https?:\/\//i.test(url) && URL.canParse(url)) return
  const localPath = decodeURIComponent(url.split(/[?#]/, 1)[0])
  if (!assets.files.has(localPath)) throw new Error(`Invalid image or missing public file: ${url}`)
  if (!assets.ratios[url] && /\.(?:png|jpe?g|webp|gif|avif)$/i.test(localPath)) {
    const { width, height } = imageSize(fs.readFileSync(path.join(root, 'public', localPath)))
    assets.ratios[url] = `${width} / ${height}`
  }
}

function parseMarkdown(markdown, assets) {
  if (!markdown.trim()) throw new Error('Empty markdown')
  const tree = markdownParser.parse(markdown)
  const definitions = new Map()
  const references = []

  // Work on the parsed tree, never on code samples or the published Markdown.
  function visit(node) {
    if (node.type === 'image') checkImage(node.url, assets)
    if (node.type === 'definition') definitions.set(node.identifier, node.url)
    if (node.type === 'imageReference') references.push(node.identifier)
    if (node.type === 'html') {
      for (const [tag] of node.value.matchAll(/<img\b[^>]*>/gi)) {
        const src = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
        checkImage(src?.[1] ?? src?.[2] ?? src?.[3] ?? '', assets)
      }
    }
    if (node.type === 'text') {
      node.value = node.value
        .replace(/^:::(?:\w+\[([^\]]*)\])?[ \t]*$/gm, '$1')
        .replace(/^::github\{[^}]*\}$/gm, '')
    }
    node.children?.forEach(visit)
  }
  visit(tree)
  for (const id of references) checkImage(definitions.get(id), assets)
  return tree
}

const blocks = new Set(['root', 'list', 'listItem', 'blockquote', 'table', 'tableRow', 'footnoteDefinition'])

function searchText(node) {
  if (node.type === 'break') return ' '
  if (node.type === 'text') return node.value.replace(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i, '')
  if (!node.children) return toString(node, { includeHtml: false })
  return node.children.map(searchText).join(blocks.has(node.type) ? ' ' : '')
}

function metadata(slug, data, tree, assets) {
  if (typeof data.title !== 'string' || !data.title.trim()) throw new Error('Missing title')
  for (const key of ['description', 'category', 'image', 'lang']) {
    if (data[key] != null && typeof data[key] !== 'string') throw new Error(`Invalid ${key}`)
  }
  const { tags = [] } = data
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string' || !tag.trim())) {
    throw new Error('Expected tags to be an array of non-empty strings')
  }
  const published = date(data.published, 'published')
  const updated = data.updated === undefined ? undefined : date(data.updated, 'updated')
  if (updated && updated < published) throw new Error('updated precedes published')
  const image = data.image?.trim() || undefined
  if (image) checkImage(image, assets)
  const firstParagraph = tree.children.find((node) => node.type === 'paragraph')
  const excerpt = firstParagraph ? toString(firstParagraph, { includeHtml: false }).trim() : ''
  const { words, minutes } = readingTime(toString(tree))
  return {
    slug,
    title: data.title.trim(),
    published,
    updated,
    description: data.description?.trim() || excerpt,
    image,
    lang: data.lang?.trim() || undefined,
    category: data.category?.trim() || '',
    tags: tags.map((tag) => tag.trim()),
    minutes: Math.max(1, Math.round(minutes)),
    words,
  }
}

function writeJson(name, data) {
  const file = path.join(output, name)
  const json = `${JSON.stringify(data)}\n`
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === json) return
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, json)
}

export function generateContent() {
  const assets = {
    files: new Set(listFiles(path.join(root, 'public')).map((file) => `/${file}`)),
    ratios: Object.create(null),
  }
  const files = listFiles(path.join(content, 'posts'))
    .filter((file) => /\.md$/i.test(file))
    .map((file) => `posts/${file}`)
  const pages = new Map()
  const posts = []
  const search = Object.create(null)
  for (const file of [...files, ...specPages.map((name) => `spec/${name}.md`)]) {
    try {
      const { data, markdown } = readSource(file)
      const isPost = file.startsWith('posts/')
      if (isPost && data.draft) continue
      const slug = isPost ? postSlug(file, data) : path.basename(file, '.md')
      if (pages.has(slug)) throw new Error(`Duplicate page path: ${slug}`)
      const tree = parseMarkdown(markdown, assets)
      pages.set(slug, { markdown })
      if (isPost) {
        posts.push(metadata(slug, data, tree, assets))
        search[slug] = searchText(tree).replace(/\s+/g, ' ').trim()
      }
    } catch (error) {
      throw new Error(`${file}: ${error.message}`, { cause: error })
    }
  }
  posts.sort(
    (a, b) =>
      b.published.localeCompare(a.published) || archiveOrder.indexOf(a.slug) - archiveOrder.indexOf(b.slug),
  )

  // Validate everything before replacing any output. Prune renamed or unpublished pages.
  const pagesDir = path.join(output, 'pages')
  if (fs.existsSync(pagesDir)) {
    for (const file of listFiles(pagesDir)) {
      if (file.endsWith('.json') && !pages.has(file.slice(0, -5))) fs.unlinkSync(path.join(pagesDir, file))
    }
  }
  for (const [slug, page] of pages) writeJson(`pages/${slug}.json`, page)
  writeJson('posts.json', posts)
  writeJson('ratios.json', assets.ratios)
  writeJson('search.json', search)
  return posts
}

const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>'
const sitemapNamespace = 'http://www.sitemaps.org/schemas/sitemap/0.9'

function escapeXml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function writeFeeds(dist, siteUrl, siteName) {
  const posts = JSON.parse(fs.readFileSync(path.join(output, 'posts.json'), 'utf8'))
  const base = new URL(`${siteUrl.toString().replace(/\/+$/, '')}/`)
  const url = (route) => new URL(route, base).href
  const postRoute = ({ slug }) => `posts/${slug}/`
  const routes = ['', 'archive/', ...specPages.map((slug) => `${slug}/`)]
  for (let page = 2; page <= Math.ceil(posts.length / 8); page++) {
    routes.push(`${page}/`)
  }

  const items = posts.map((post) => {
    const link = escapeXml(url(postRoute(post)))
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(post.published).toUTCString()}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>`
  })
  const rss = `${xmlHeader}
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteName)}</title>
    <description>${escapeXml(siteName)}</description>
    <link>${escapeXml(base.href)}</link>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(url('rss.xml'))}" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>`

  const locations = [...routes, ...posts.map(postRoute)].map(
    (route) => `  <url><loc>${escapeXml(url(route))}</loc></url>`,
  )
  const sitemap = `${xmlHeader}
<urlset xmlns="${sitemapNamespace}">
${locations.join('\n')}
</urlset>`
  const index = `${xmlHeader}
<sitemapindex xmlns="${sitemapNamespace}">
  <sitemap><loc>${escapeXml(url('sitemap-0.xml'))}</loc></sitemap>
</sitemapindex>`
  const robots = `User-agent: *\nAllow: /\nSitemap: ${url('sitemap-index.xml')}`

  fs.mkdirSync(dist, { recursive: true })
  for (const [file, body] of Object.entries({
    'robots.txt': robots,
    'rss.xml': rss,
    'sitemap-index.xml': index,
    'sitemap-0.xml': sitemap,
  })) {
    fs.writeFileSync(path.join(dist, file), `${body}\n`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const posts = generateContent()
  console.log(`Generated ${posts.length} posts and ${specPages.length} pages`)
}
