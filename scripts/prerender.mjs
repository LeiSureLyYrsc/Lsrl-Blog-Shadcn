import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { render, routes, site } from '../.ssg/entry-server.js'
import { writeFeeds } from './content.mjs'

const template = await readFile('dist/index.html', 'utf8')
for (const path of routes) {
  const { head, html } = await render(path)
  const target = join('dist', path.endsWith('/') ? path + 'index.html' : path)
  await mkdir(dirname(target), { recursive: true })
  const document = template
    .replace('<!--site-head-->', () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${html}</div>`)
  await writeFile(target, document)
}
writeFeeds('dist', site.url, site.name)
console.log(`Rendered ${routes.length} static pages, RSS and sitemap`)
