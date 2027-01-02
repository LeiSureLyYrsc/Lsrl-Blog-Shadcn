import type { APIContext } from 'astro'
import { APP_CONFIG as site } from '@/config'

export function GET(context: APIContext) {
  const base = context.site ?? new URL(site.url)
  const sitemapUrl = new URL('/sitemap-index.xml', base).href
  const body = `User-agent: *\nAllow: /\nSitemap: ${sitemapUrl}\n`
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
