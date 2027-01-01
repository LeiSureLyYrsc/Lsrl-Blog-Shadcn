import { APP_CONFIG as site, pageSize, sections } from '@/config'
import data from '@/generated/posts.json'
import type { Post } from '@/types'

export const posts: Post[] = data
export const totalPages = Math.max(1, Math.ceil(posts.length / pageSize))
export const listUrl = (n: number) => n === 1 ? '/' : `/${n}/`
export const postUrl = (post: Post) => `/posts/${post.slug}/`
export const archiveUrl = (type: 'category' | 'tag', value: string) =>
  value ? `/archive/?${type}=${encodeURIComponent(value)}` : '/archive/?uncategorized=true'

function counts(values: string[]) {
  const map = new Map<string, number>()
  for (const value of values) map.set(value, (map.get(value) || 0) + 1)
  return [...map].sort((a, b) => b[1] - a[1])
}
export const categories = counts(posts.map(post => post.category))
export const tags = counts(posts.flatMap(post => post.tags))

export function resolvePage(path: string) {
  let slug: string
  try {
    slug = decodeURI(path).replace(/^\/|\/$/g, '')
  } catch {
    return { kind: 'error' } as const
  }
  const section = sections.find(item => item === slug)
  if (section) return { kind: 'section', section, key: section } as const
  if (slug === 'archive') return { kind: 'archive' } as const
  const index = posts.findIndex(post => `posts/${post.slug}` === slug)
  if (index >= 0) return { kind: 'post', index, post: posts[index], key: posts[index].slug } as const
  const page = slug === '' ? 1 : Number(slug)
  if ((!slug || String(page) === slug) && Number.isInteger(page) && page >= 1 && page <= totalPages) {
    return { kind: 'home', page } as const
  }
  return { kind: 'error' } as const
}
export type Page = ReturnType<typeof resolvePage>

export function activeSection(path: string) {
  const page = resolvePage(path)
  if (page.kind === 'section') return page.section
  return page.kind === 'post' ? 'home' : page.kind
}

export function articleSchema(post: Post) {
  return {
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: post.title, description: post.description || site.bio,
    url: site.url + postUrl(post), image: new URL(post.image || site.avatar, site.url).href,
    datePublished: post.published, dateModified: post.updated || post.published,
    author: { '@type': 'Person', name: site.author },
  }
}
