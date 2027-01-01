import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  ArrowUpRightIcon, BookMarkedIcon, CircleAlertIcon, InfoIcon,
  LightbulbIcon, OctagonAlertIcon, TriangleAlertIcon,
} from 'lucide-react'
import { HighlightedCodeBlock } from '@/components/common/HighlightedCodeBlock'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { APP_CONFIG } from '@/config'
import imageRatios from '@/generated/ratios.json'
import { useI18n } from '@/i18n'
import { imageHandlers, remarkArticle } from '@/lib/markdown'
import { cn } from '@/lib/utils'

export interface Heading {
  id: string
  text: string
  depth: 2 | 3
}

interface MarkdownViewProps {
  markdown: string
  className?: string
  onHeadings?: (items: Heading[]) => void
}

const ratios: Record<string, string> = imageRatios
const alerts = {
  note: { icon: InfoIcon, variant: 'info' },
  tip: { icon: LightbulbIcon, variant: 'success' },
  important: { icon: CircleAlertIcon, variant: 'info' },
  warning: { icon: TriangleAlertIcon, variant: 'warning' },
  caution: { icon: OctagonAlertIcon, variant: 'destructive' },
} as const

function isExternal(href: string) {
  if (!/^(?:https?:)?\/\//i.test(href)) return false
  try {
    return new URL(href, APP_CONFIG.url).origin !== new URL(APP_CONFIG.url).origin
  } catch {
    return false
  }
}

const components: Components = {
  h2: ({ id, children }) => (
    <h2 id={id} className="mt-7 scroll-mt-24 text-2xl leading-snug font-semibold first:mt-0 sm:text-[1.625rem]">
      {children}
    </h2>
  ),
  h3: ({ id, children }) => (
    <h3 id={id} className="mt-4 scroll-mt-24 text-xl leading-snug font-semibold first:mt-0">
      {children}
    </h3>
  ),
  p: ({ node, children }) => {
    const repo = typeof children === 'string' && /^::github\{repo=["']([\w.-]+\/[\w.-]+)["']\}$/.exec(children)?.[1]
    if (repo) {
      return (
        <a href={`https://github.com/${repo}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex max-w-full items-center gap-2 self-start rounded-md border px-4 py-3 font-medium hover:bg-muted">
          <BookMarkedIcon aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0">{repo}</span>
          <ArrowUpRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </a>
      )
    }
    const items = node?.children.filter((child) => child.type !== 'text' || child.value.trim())
    if (items?.length === 3 && items.every((item) => item.type === 'element' && item.tagName === 'img')) {
      return (
        <div className="grid items-start justify-items-center gap-5 sm:grid-cols-3">
          {items.map((image, i) => {
            if (image.type !== 'element' || !image.properties.src) return null
            const caption = String(image.properties.alt ?? '')
            return (
              <figure key={i} className="flex max-w-56 flex-col gap-2 text-center">
                <img src={String(image.properties.src)} alt={caption} loading="lazy" className="h-auto w-full rounded-lg"
                  style={{ aspectRatio: ratios[String(image.properties.src)] }} />
                <figcaption className="text-sm font-medium">{caption}</figcaption>
              </figure>
            )
          })}
        </div>
      )
    }
    return <p>{children}</p>
  },
  ul: ({ children }) => <ul className="list-disc pl-6 marker:text-muted-foreground">{children}</ul>,
  ol: ({ start, children }) => <ol start={start} className="list-decimal pl-6">{children}</ol>,
  li: ({ children }) => <li className="my-1 [&>p+p]:mt-2">{children}</li>,
  a: ({ href, title, children }) => {
    if (!href) return <>{children}</>
    const external = isExternal(href)
    return (
      <a href={href} title={title} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}
        className="font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary">
        {children}
      </a>
    )
  },
  img: ({ src, alt, title, width }) => src ? (
    <img src={src} alt={alt ?? ''} title={title} width={width} loading="lazy" decoding="async"
      style={{ aspectRatio: ratios[src] }}
      className="mx-auto my-3 block h-auto max-w-full rounded-lg first:mt-0 last:mb-0" />
  ) : null,
  blockquote: ({ children }) => (
    <blockquote className="flex min-w-0 flex-col gap-3 border-l-3 border-border pl-4 text-muted-foreground">
      {children}
    </blockquote>
  ),
  aside: function ArticleAlert({ node, title, children }) {
    const { t } = useI18n()
    const kind = node?.properties['data-kind'] as keyof typeof alerts
    const { icon: Icon, variant } = alerts[kind]
    return (
      <Alert role="note" variant={variant} className="gap-y-1 px-4 py-3">
        <Icon aria-hidden />
        <AlertTitle>{title || t(`markdown.${kind}`)}</AlertTitle>
        <AlertDescription className="min-w-0">
          <div className="text-[16px] leading-[1.85]">{children}</div>
        </AlertDescription>
      </Alert>
    )
  },
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">{children}</code>
  ),
  pre: ({ node, children }) => {
    const code = node?.children[0]
    if (code?.type !== 'element' || code.tagName !== 'code') return <pre>{children}</pre>
    const language = /language-([^\s,]+)/.exec(String(code.properties.className))?.[1]
    const value = code.children.map((child) => child.type === 'text' ? child.value : '').join('')
    return <HighlightedCodeBlock language={language} title={language} code={value} />
  },
  table: ({ children }) => <Table>{children}</Table>,
  thead: ({ children }) => <TableHeader>{children}</TableHeader>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ style, children }) => <TableHead style={style}>{children}</TableHead>,
  td: ({ style, children }) => <TableCell style={style}>{children}</TableCell>,
  hr: () => <Separator decorative={false} className="my-3" />,
}

export function MarkdownView({ markdown, className, onHeadings }: MarkdownViewProps) {
  const root = useRef<HTMLDivElement>(null)
  const reportHeadings = useEffectEvent(() => {
    if (!root.current || !onHeadings) return
    const nodes = root.current.querySelectorAll('h2[id], h3[id]')
    onHeadings(Array.from(nodes, (node) => ({
      id: node.id,
      text: node.textContent?.trim() ?? '',
      depth: node.tagName === 'H2' ? 2 : 3,
    })))
  })
  useEffect(() => { reportHeadings() }, [markdown, Boolean(onHeadings)])

  const content = useMemo(() => (
    <ReactMarkdown skipHtml remarkPlugins={[remarkGfm, remarkArticle]}
      remarkRehypeOptions={{ handlers: imageHandlers }} components={components}>
      {markdown}
    </ReactMarkdown>
  ), [markdown])

  return (
    <div ref={root} className={cn(
      'flex min-w-0 flex-col gap-4 text-[16px] leading-[1.85] wrap-anywhere text-foreground sm:text-[17px]',
      '[&_:is(h4,h5,h6)]:mt-2 [&_:is(h4,h5,h6)]:scroll-mt-24 [&_:is(h4,h5,h6)]:font-semibold [&_h4]:text-lg',
      className,
    )}>
      {content}
    </div>
  )
}
