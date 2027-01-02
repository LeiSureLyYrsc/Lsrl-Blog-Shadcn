import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { slug as slugify } from 'github-slugger'
import { parse, stringify } from 'yaml'

const postsDir = fileURLToPath(new URL('../src/content/posts/', import.meta.url))
const specPages = ['about', 'contact', 'friends', 'donate']

function readFrontmatterSlug(filePath) {
  const source = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const header = /^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m.exec(source)
  if (header?.index !== 0) return null
  const data = parse(header[1]) ?? {}
  return typeof data?.slug === 'string' && data.slug.trim() ? data.slug.trim() : null
}

function normalizeSlug(raw) {
  return raw
    .replace(/\.md$/i, '')
    .replace(/\/index$/i, '')
    .split('/')
    .map((part) => slugify(part.trim()))
    .join('/')
}

function hasPageSlug(targetSlug) {
  if (specPages.includes(targetSlug)) return true
  const entries = readdirSync(postsDir, { recursive: true, withFileTypes: true })
  return entries.some((entry) => {
    if (!entry.isFile() || !/\.md$/i.test(entry.name)) return false
    const full = path.join(entry.parentPath, entry.name)
    const rel = path.relative(postsDir, full).split(path.sep).join('/')
    const explicit = readFrontmatterSlug(full)
    return normalizeSlug(explicit ?? rel) === targetSlug
  })
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      slug: { type: 'string', short: 's' },
      category: { type: 'string', short: 'c' },
      tags: { type: 'string', short: 't' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) {
    console.log('用法：bun run new-post ["文章标题"] [--slug linux/my-post] [--category Linux] [--tags "Linux,KDE"]')
    console.log('不传参数时创建示例草稿。草稿默认不进入站点构建。')
    return
  }
  if (positionals.length > 1) throw new Error('包含空格的标题请用双引号括起来。')
  const published = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
  const title = (positionals[0] ?? '我的第一篇技术笔记').trim()
  if (!title || /[\r\n]/.test(title)) throw new Error('标题必须为非空的单行文字。')
  const slug = values.slug ?? (positionals.length ? slugify(title) : `example-${published}`)
  const parts = slug.split('/')
  for (const part of parts) {
    if (
      !/^[\p{L}\p{N}_-]+$/u.test(part) ||
      slugify(part) !== part ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(part)
    ) {
      throw new Error('请用 --slug 指定有效路径，如 linux/my-post。允许小写字母、中文、数字、短横线和下划线。')
    }
  }
  if (hasPageSlug(slug)) throw new Error('路径已存在或被占用，请换一个 --slug。')

  const tags = [...new Set((values.tags ?? '').split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))]
  const header = stringify({
    title,
    published,
    description: '',
    image: '',
    category: values.category?.trim() || '博客',
    tags,
    slug,
    draft: true,
    lang: 'zh_CN',
  })
  const markdown = [
    '---',
    header.trimEnd(),
    '---',
    '',
    '在这里概括你遇到的问题和解决方法。未填写 description 时，这一段会成为文章摘要。',
    '',
    '## 问题背景',
    '',
    '说明使用的环境和预期结果。',
    '',
    '## 操作步骤',
    '',
    '按顺序记录可以复现的操作，例如：',
    '',
    '```bash',
    'bun --version',
    '```',
    '',
    '> [!TIP]',
    '> 替换上述示例，并在发布前检查命令和截图中是否有敏感信息。',
    '',
    '## 验证结果',
    '',
    '写下实际结果和需要注意的限制。',
    '',
  ].join('\n')

  const root = realpathSync(postsDir)
  let directory = root
  for (const segment of parts.slice(0, -1)) {
    const next = path.join(directory, segment)
    mkdirSync(next, { recursive: true })
    directory = realpathSync(next)
    if (!directory.startsWith(root + path.sep)) throw new Error('目标目录不可指向文章目录之外。')
  }
  const file = path.join(directory, `${parts.at(-1)}.md`)
  writeFileSync(file, markdown, { encoding: 'utf8', flag: 'wx' })
  console.log(`已创建：${path.relative(process.cwd(), file)}`)
  console.log(`发布路径：/posts/${slug}/`)
  console.log('写好后将 draft 改为 false，再运行 bun run dev 预览。')
}

try {
  main()
} catch (error) {
  console.error('创建失败：' + (error.code === 'EEXIST' ? '文件已存在，不会覆盖。' : error.message))
  process.exitCode = 1
}
