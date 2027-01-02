import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { slug as slugify } from 'github-slugger'
import { parse } from 'yaml'

const read = (file) => readFileSync(join('dist', file), 'utf8')
const files = new Set(readdirSync('dist', { recursive: true }).map((file) => file.replaceAll('\\', '/')))

function listPublishedPosts() {
  const dir = 'src/content/posts'
  const entries = readdirSync(dir, { recursive: true, withFileTypes: true })
  const posts = []
  for (const entry of entries) {
    if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue
    const full = join(entry.parentPath, entry.name)
    const source = readFileSync(full, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    const header = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(source)
    if (header?.index !== 0) continue
    const data = parse(header[1]) ?? {}
    if (data.draft) continue
    const rel = relative(dir, full).split(sep).join('/')
    const rawSlug = typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim() : rel
    const slug = rawSlug
      .replace(/\.md$/i, '')
      .replace(/\/index$/i, '')
      .split('/')
      .map((part) => slugify(part.trim()))
      .join('/')
    const body = source.slice(header[0].length)
    posts.push({ slug, hasCodeFence: /^```/m.test(body) })
  }
  return posts
}

const posts = listPublishedPosts()
const sitemap = read('sitemap-0.xml')
const feed = read('rss.xml')
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => new URL(m[1]))
assert.ok(urls.length > 0, 'Sitemap has no URLs')
const origin = urls[0].origin
assert.equal((feed.match(/<item>/g) || []).length, posts.length, 'RSS item count mismatch')
assert.ok(read('sitemap-index.xml').includes(`${origin}/sitemap-0.xml`), 'sitemap-index missing sitemap-0.xml')
assert.ok(read('robots.txt').includes(`${origin}/sitemap-index.xml`), 'robots.txt missing sitemap-index.xml')
assert.match(read('404.html'), /noindex/, '404.html missing noindex')
assert.ok(files.has('search-index.json'), 'Missing dist/search-index.json')

const pages = new Map()
for (const url of urls) {
  assert.equal(url.origin, origin, `Unexpected origin in sitemap: ${url.href}`)
  const route = decodeURI(url.pathname)
  const html = read(`${route}index.html`)
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `Expected strictly 1 <h1> on ${route}`)
  assert.ok(html.includes('<main ') && html.includes('rel="canonical"'), `Missing <main> or canonical on ${route}`)
  assert.match(html, /<nav [^>]*app-glass-dock/, `Missing mobile dock on ${route}`)
  assert.match(html, /<button [^>]*data-dock-item[^>]*aria-haspopup="dialog"/, `Missing dock menu on ${route}`)
  assert.ok(html.includes('app-loading-bar'), `Missing loading bar on ${route}`)
  assert.ok(html.includes('app-page-enter'), `Missing page transition on ${route}`)
  assert.ok(html.includes('aria-keyshortcuts="Control+k Meta+k"'), `Missing command palette on ${route}`)
  assert.ok(html.includes('data-blog-grid'), `Missing persistent sidebar grid on ${route}`)
  assert.ok(html.includes('data-astro-transition-persist="blog-sidebar"'), `Missing persistent blog-sidebar island on ${route}`)
  assert.match(html, /<header\b[\s\S]*?\/favicon\/Murasame-logo\.jpg[\s\S]*?<\/header>/, `Missing site favicon logo in header on ${route}`)
  assert.ok(html.includes('data-layout-toggle'), `Missing desktop layout toggle on ${route}`)
  pages.set(route, html)
}

for (const route of ['/', '/archive/', '/friends/', '/about/', '/contact/', '/donate/']) {
  assert.ok(pages.has(route), `Missing core route: ${route}`)
}

// Ensure SSR active route matches the generated page (prevents hydration mismatch)
assert.match(pages.get('/archive/'), /href="\/archive\/"[^>]*aria-current="page"/, 'SSR /archive/ should mark /archive/ active')
assert.doesNotMatch(pages.get('/archive/'), /href="\/"[^>]*aria-current="page"/, 'SSR /archive/ must not mark / active')

// Ensure no container directives leaked unrendered outside code/pre blocks
for (const [route, html] of pages) {
  const withoutCode = html.replace(/<pre\b[\s\S]*?<\/pre>/gi, '').replace(/<code\b[\s\S]*?<\/code>/gi, '')
  assert.doesNotMatch(withoutCode, /:::(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\b/i, `Unrendered directive leaked on ${route}`)
}

for (const { slug, hasCodeFence } of posts) {
  const path = `/posts/${slug}/`
  const html = pages.get(path)
  assert.ok(html?.includes('BlogPosting'), `Missing BlogPosting schema on ${path}`)
  assert.ok(feed.includes(encodeURI(path)) || feed.includes(path), `Missing RSS entry for ${path}`)
  if (hasCodeFence) {
    assert.ok(html.includes('data-slot="code-block"'), `Missing build-time CodeBlock chrome on ${path}`)
    assert.ok(html.includes('class="astro-code'), `Missing build-time Shiki highlighting on ${path}`)
  }
}

let links = 0
for (const [route, html] of pages) {
  // Ignore attributes inside escaped code text or inline script bodies.
  const withoutScripts = html.replace(/<script\b[\s\S]*?<\/script>/gi, '')
  for (const [, value] of withoutScripts.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
    const clean = value.replaceAll('&amp;', '&')
    if (clean.startsWith('mailto:') || clean.startsWith('tel:') || clean.startsWith('data:')) continue
    const url = new URL(clean, origin + route)
    if (url.origin !== origin) continue
    links++
    const path = decodeURI(url.pathname)
    const target = pages.get(path)
    const detail = `${route} -> ${value}`
    if (!target) {
      assert.ok(files.has(path.replace(/^\//, '')), `Broken internal asset/link: ${detail}`)
    } else if (url.hash) {
      const anchor = decodeURIComponent(url.hash.slice(1))
      assert.ok(target.includes(`id="${anchor}"`), `Broken anchor link: ${detail}`)
    }
  }
}

console.log(`Verified ${pages.size} static pages, ${posts.length} RSS entries and ${links} internal references`)
