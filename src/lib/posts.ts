import { getCollection, type CollectionEntry } from 'astro:content'
import { toString } from 'mdast-util-to-string'
import readingTime from 'reading-time'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import type { Post } from '@/types'
import { resolvePublicImageMeta } from './markdown-plugins.mjs'

// The legacy archive has dates without timestamps. Preserve exact order for the two ties.
const archiveOrder = [
  'blog/add-welcome-overlay',
  'linuxdesktop/kde-hibernate',
  'linuxdesktop/grub-hibernate',
  'blog/add-friend-links',
  'linuxserver/sshkey',
  'linuxserver/swap',
]

interface MdNode {
  type?: string
  value?: string
  children?: MdNode[]
}

const mdParser = unified().use(remarkParse as never).use(remarkGfm as never) as {
  parse(source: string): MdNode
}
const blockTypes = new Set([
  'root',
  'list',
  'listItem',
  'blockquote',
  'table',
  'tableRow',
  'footnoteDefinition',
])

function stripDirectives(text: string): string {
  return text
    .replace(/^:::(?:\w+\[([^\]]*)\])?[ \t]*$/gm, '$1')
    .replace(/^::github\{[^}]*\}$/gm, '')
}

function extractPlainSearchText(node: unknown): string {
  const n = node as { type?: string; value?: string; children?: unknown[] }
  if (n.type === 'break') return ' '
  if (n.type === 'text') {
    return stripDirectives(
      (n.value ?? '').replace(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\[[^\]]*\])?\s*/i, ''),
    )
  }
  if (!Array.isArray(n.children)) {
    return toString(node as Parameters<typeof toString>[0], { includeHtml: false })
  }
  return n.children.map(extractPlainSearchText).join(blockTypes.has(n.type ?? '') ? ' ' : '')
}

export interface PublishedPostEntry {
  entry: CollectionEntry<'posts'>
  post: Post
  searchText: string
}

let cachedPromise: Promise<PublishedPostEntry[]> | undefined

async function loadPublishedEntries(): Promise<PublishedPostEntry[]> {
  const entries = await getCollection('posts', (item) => !item.data.draft)
  const items: PublishedPostEntry[] = entries.map((entry) => {
    const { data, body = '' } = entry
    const image = data.image?.trim() || undefined
    if (image) {
      resolvePublicImageMeta(image, `posts/${entry.id}`)
    }
    const tree = mdParser.parse(body)
    const firstParagraph = (tree.children ?? []).find((node) => node.type === 'paragraph')
    const rawExcerpt = firstParagraph
      ? stripDirectives(toString(firstParagraph, { includeHtml: false })).trim()
      : ''
    const plain = toString(tree, { includeHtml: false })
    const { words, minutes } = readingTime(plain)
    const post: Post = {
      slug: entry.id,
      title: data.title.trim(),
      published: data.published,
      updated: data.updated,
      description: data.description?.trim() || rawExcerpt,
      image,
      lang: data.lang?.trim() || undefined,
      category: data.category?.trim() || '',
      tags: data.tags.map((t) => t.trim()).filter(Boolean),
      minutes: Math.max(1, Math.round(minutes)),
      words,
    }
    return {
      entry,
      post,
      searchText: extractPlainSearchText(tree).replace(/\s+/g, ' ').trim(),
    }
  })

  items.sort((a, b) => {
    const dateDiff = b.post.published.localeCompare(a.post.published)
    if (dateDiff !== 0) return dateDiff
    return archiveOrder.indexOf(a.post.slug) - archiveOrder.indexOf(b.post.slug)
  })
  return items
}

export async function getPublishedEntries(): Promise<PublishedPostEntry[]> {
  if (import.meta.env.DEV) {
    return loadPublishedEntries()
  }
  cachedPromise ??= loadPublishedEntries()
  return cachedPromise
}

export async function getPublishedPosts(): Promise<Post[]> {
  return (await getPublishedEntries()).map((item) => item.post)
}

function countSorted(values: string[]): Array<[string, number]> {
  const map = new Map<string, number>()
  for (const value of values) {
    map.set(value, (map.get(value) ?? 0) + 1)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
}

export interface BlogTaxonomies {
  categories: Array<[string, number]>
  tags: Array<[string, number]>
}

export async function getTaxonomies(): Promise<BlogTaxonomies> {
  const posts = await getPublishedPosts()
  return {
    categories: countSorted(posts.map((p) => p.category)),
    tags: countSorted(posts.flatMap((p) => p.tags)),
  }
}

export async function getBlogStats() {
  const posts = await getPublishedPosts()
  const { categories, tags } = await getTaxonomies()
  const totalWords = posts.reduce((sum, p) => sum + p.words, 0)
  return {
    posts: posts.length,
    categories: categories.length,
    tags: tags.length,
    words: totalWords,
  }
}

export async function buildSearchIndex(): Promise<Record<string, string>> {
  const entries = await getPublishedEntries()
  const index: Record<string, string> = Object.create(null)
  for (const item of entries) {
    index[item.post.slug] = item.searchText
  }
  return index
}
