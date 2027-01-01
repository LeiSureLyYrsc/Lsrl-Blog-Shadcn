import GithubSlugger from 'github-slugger'
import type { Options } from 'react-markdown'

// Obtain the installed parser's node types through react-markdown's public API.
type Handlers = NonNullable<NonNullable<Options['remarkRehypeOptions']>['handlers']>
type Parent = NonNullable<Parameters<NonNullable<Handlers['root']>>[2]>
type Root = Extract<Parent, { type: 'root' }>
type Child = Parent['children'][number]

const directive = /^ {0,3}:::(NOTE|TIP|IMPORTANT|WARNING|CAUTION)(?:\[([^\]]*)\])?\s*$/i

// A directive can start mid-paragraph or span several blocks. Only count delimiters
// parsed as literal paragraph text (never fenced, indented or inline code).
function normalizeDirectives(tree: Root, markdown: string) {
  if (!markdown.includes(':::')) return
  const lines = markdown.split(/\r?\n/)
  let start: number | undefined
  let changed = false
  for (const block of tree.children) {
    if (block.type !== 'paragraph') continue
    for (const node of block.children) {
      if (node.type !== 'text' || !node.position || !node.value.includes(':::')) continue
      for (let i = node.position.start.line - 1; i < node.position.end.line; i++) {
        if (start === undefined) {
          if (directive.test(lines[i])) start = i
        } else if (lines[i].trim() === ':::') {
          lines[start] = lines[start].replace(directive, '\n> [!$1][$2]')
          for (let j = start + 1; j < i; j++) lines[j] = `> ${lines[j]}`
          lines[i] = ''
          start = undefined
          changed = true
        }
      }
    }
  }
  if (changed) return lines.join('\n')
}

function markAlert(quote: Extract<Child, { type: 'blockquote' }>) {
  const paragraph = quote.children[0]
  if (paragraph?.type !== 'paragraph') return
  const first = paragraph.children[0]
  if (first?.type !== 'text') return
  const marker = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\[([^\]]*)\])?[ \t]*(?:\r?\n|$)/i.exec(first.value)
  if (!marker) return
  quote.data = { hName: 'aside', hProperties: { 'data-kind': marker[1].toLowerCase(), title: marker[2] } }
  first.value = first.value.slice(marker[0].length)
  if (!first.value) {
    paragraph.children.shift()
    if (paragraph.children[0]?.type === 'break') paragraph.children.shift()
  }
  if (!paragraph.children.length) quote.children.shift()
}

function textOf(node: Child): string {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value
  return 'children' in node ? node.children.map(textOf).join('') : ''
}

export function remarkArticle(this: { parse: (source: string) => unknown }) {
  return (input: Root, file: { toString(): string }) => {
    const source = normalizeDirectives(input, file.toString())
    const tree = source ? this.parse(source) as Root : input
    const slugger = new GithubSlugger()
    const headings: Extract<Child, { type: 'heading' }>[] = []
    function visit(parent: Parent) {
      for (const node of parent.children) {
        if (node.type === 'heading') headings.push(node)
        if (node.type === 'blockquote') markAlert(node)
        if ('children' in node) visit(node)
      }
    }
    visit(tree)
    const shift = headings.some((heading) => heading.depth === 1) ? 1 : 0
    for (const heading of headings) {
      const depth = Math.min(heading.depth + shift, 6)
      const id = slugger.slug(textOf(heading).trim()) || slugger.slug('section')
      heading.data = { hName: `h${depth}`, hProperties: { id } }
    }
    return tree
  }
}

// Never parse arbitrary HTML. Rebuild only image tags, with a fixed attribute
// allowlist. ReactMarkdown applies the same URL policy as for Markdown images.
export const imageHandlers: Handlers = {
  html(_, { value }: { value: string }) {
    const tags = value.trim().split(/(?<=>)\s*(?=<img\s)/i)
    if (!tags.every((tag) => /^<img\s+[^<>]*>$/i.test(tag))) return
    return tags.map((tag) => {
      const attrs = Object.fromEntries(
        Array.from(tag.matchAll(/\s(src|alt|width)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi),
          ([, key, double, single, bare]) => [key.toLowerCase(), double ?? single ?? bare]),
      )
      return {
        type: 'element', tagName: 'img', children: [],
        properties: {
          src: attrs.src, alt: attrs.alt ?? '',
          width: /^\d{1,4}$/.test(attrs.width) ? Number(attrs.width) : undefined,
        },
      }
    })
  },
}
