import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const read = file => readFileSync(join('dist', file), 'utf8')
const files = new Set(readdirSync('dist', { recursive: true }).map(file => file.replaceAll('\\', '/')))
const posts = JSON.parse(readFileSync('src/generated/posts.json', 'utf8'))
const sitemap = read('sitemap-0.xml')
const feed = read('rss.xml')
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m => new URL(m[1]))
const origin = urls[0].origin
assert.equal((feed.match(/<item>/g) || []).length, posts.length)
assert.ok(read('sitemap-index.xml').includes(`${origin}/sitemap-0.xml`))
assert.ok(read('robots.txt').includes(`${origin}/sitemap-index.xml`))
assert.match(read('404.html'), /noindex/)
const pages = new Map()
for (const url of urls) {
  assert.equal(url.origin, origin)
  const route = decodeURI(url.pathname)
  const html = read(route + 'index.html')
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, route)
  assert.ok(html.includes('<main ') && html.includes('rel="canonical"'), route)
  // These controls must be part of every static entry, not just the homepage.
  assert.match(html, /<nav [^>]*app-glass-dock/, `Missing mobile dock on ${route}`)
  assert.match(html, /<button [^>]*data-dock-item[^>]*aria-haspopup="dialog"/, `Missing dock menu on ${route}`)
  assert.ok(html.includes('class="app-loading-bar '), `Missing loading bar on ${route}`)
  assert.ok(html.includes('class="app-page-enter '), `Missing page transition on ${route}`)
  assert.ok(html.includes('aria-keyshortcuts="Control+k Meta+k"'), `Missing command palette on ${route}`)
  pages.set(route, html)
}
for (const route of ['/', '/archive/', '/friends/', '/about/', '/contact/', '/donate/']) assert.ok(pages.has(route), route)
for (const { slug } of posts) {
  const path = `/posts/${slug}/`
  assert.ok(pages.get(path)?.includes('BlogPosting'), path)
  assert.ok(feed.includes(encodeURI(path)), path)
}

let links = 0
for (const [route, html] of pages) {
  // Only attributes emitted by the renderer, not escaped HTML in code blocks.
  for (const [, value] of html.matchAll(/ (?:src|href)="([^"]+)"/g)) {
    const url = new URL(value.replaceAll('&amp;', '&'), origin + route)
    if (url.origin !== origin) continue
    links++
    const path = decodeURI(url.pathname)
    const target = pages.get(path)
    const detail = `${route} -> ${value}`
    if (!target) {
      assert.ok(files.has(path.slice(1)), detail)
    } else if (url.hash) {
      assert.ok(target.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), detail)
    }
  }
}
console.log(`Verified ${pages.size} static pages, ${posts.length} RSS entries and ${links} internal references`)
