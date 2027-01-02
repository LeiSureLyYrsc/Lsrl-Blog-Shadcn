import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { APP_CONFIG as site } from '@/config'
import { postUrl } from '@/lib/blog-urls'
import { getPublishedPosts } from '@/lib/posts'

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts()
  const base = context.site ?? new URL(site.url)
  const feedUrl = new URL('/rss.xml', base).href
  return rss({
    title: site.name,
    description: site.name,
    site: base,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: `<language>zh-CN</language><atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />`,
    items: posts.map((post) => ({
      title: post.title,
      link: postUrl(post),
      pubDate: new Date(post.published),
      description: post.description,
    })),
  })
}
