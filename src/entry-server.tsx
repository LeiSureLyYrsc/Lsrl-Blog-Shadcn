import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server.js'
import { APP_CONFIG as site, sections } from './config'
import { createPage, titleFor } from './App'
import { articleSchema, listUrl, posts, postUrl, resolvePage, totalPages } from './lib/blog'

export { site }
export const routes = [
  ...Array.from({ length: totalPages }, (_, i) => listUrl(i + 1)),
  '/archive/', ...sections.map(key => `/${key}/`), ...posts.map(postUrl), '/404.html',
]

export async function render(path: string) {
  const page = resolvePage(path)
  const title = titleFor(page)
  const post = page.kind === 'post' ? page.post : undefined
  const description = post?.description || site.bio
  const url = site.url + path
  const image = new URL(post?.image || site.avatar, site.url).href
  const schema = post && articleSchema(post)
  const head = renderToString(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    {page.kind === 'error' ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={url} />}
    <meta property="og:title" content={title} />
    <meta property="og:type" content={post ? 'article' : 'website'} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={image} />
    <meta property="og:url" content={url} />
    {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replaceAll('<', '\\u003c') }} />}
  </>)
  const html = renderToString(<StaticRouter location={path}>{await createPage(path)}</StaticRouter>)
  return { head, html }
}
