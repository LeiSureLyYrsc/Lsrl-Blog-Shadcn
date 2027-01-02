import { APP_CONFIG as site, pageSize, sections, type NavKey, type SectionKey } from '@/config'
import type { Post } from '@/types'

export function totalPagesFor(count: number): number {
  return Math.max(1, Math.ceil(count / pageSize))
}

export function listUrl(page: number): string {
  return page === 1 ? '/' : `/${page}/`
}

export function postUrl(post: Pick<Post, 'slug'> | string): string {
  const slug = typeof post === 'string' ? post : post.slug
  return `/posts/${slug}/`
}

export function archiveUrl(type: 'category' | 'tag', value: string): string {
  return value ? `/archive/?${type}=${encodeURIComponent(value)}` : '/archive/?uncategorized=true'
}

export function activeSection(path: string): NavKey | 'error' {
  let slug: string
  try {
    slug = decodeURI(path).replace(/^\/|\/$/g, '')
  } catch {
    return 'error'
  }
  if (slug === '' || /^[1-9]\d*$/.test(slug)) return 'home'
  if (slug === 'archive') return 'archive'
  if (slug.startsWith('posts/')) return 'home'
  const section = sections.find((item) => item === slug)
  if (section) return section as SectionKey
  return 'error'
}

export function isListPath(path: string): boolean {
  let slug: string
  try {
    slug = decodeURI(path).replace(/^\/|\/$/g, '')
  } catch {
    return false
  }
  return slug === '' || /^[1-9]\d*$/.test(slug) || slug === 'archive'
}

export function articleSchema(post: Post) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description || site.bio,
    url: site.url + postUrl(post),
    image: new URL(post.image || site.avatar, site.url).href,
    datePublished: post.published,
    dateModified: post.updated || post.published,
    author: { '@type': 'Person', name: site.author },
  }
}

export function resolveDockIndex(pathname: string, dockPaths: string[]): number {
  const normalized = pathname === '/' ? '/' : `${pathname.replace(/\/+$/, '')}/`
  return dockPaths.indexOf(normalized)
}
