import { Fragment, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { CalendarDaysIcon, Clock3Icon, FolderIcon, XIcon } from 'lucide-react'
import { pageSize } from '@/config'
import { useI18n } from '@/i18n'
import { archiveUrl, listUrl, posts, postUrl, totalPages } from '@/lib/blog'
import type { Post } from '@/types'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Empty, EmptyTitle } from '@/components/ui/empty'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination'
import { PageHeader } from '@/components/common/PageHeader'

export function PostInfo({ post, full = false }: { post: Post; full?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-muted-foreground tabular-nums [&_svg]:size-4">
      <time className="flex items-center gap-1.5" dateTime={post.published}><CalendarDaysIcon aria-hidden />{post.published}</time>
      <a className="flex items-center gap-1.5 hover:text-foreground" href={archiveUrl('category', post.category)}><FolderIcon aria-hidden />{post.category || t('none')}</a>
      <span className="flex items-center gap-1.5"><Clock3Icon aria-hidden />{t('minutes', { count: post.minutes })}</span>
      {full && <span>{t('words', { count: post.words })}</span>}
      {full && post.updated && <span>{t('updated')} {post.updated}</span>}
    </div>
  )
}

export function PostTags({ post }: { post: Post }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {post.tags.map(tag => (
        <a key={tag} className="hover:text-foreground hover:underline underline-offset-4" href={archiveUrl('tag', tag)}>#{tag}</a>
      ))}
    </div>
  )
}

export function Home({ page }: { page: number }) {
  const { t } = useI18n()
  return (
    <div className="min-w-0">
      <h1 className="sr-only">{t('recent')}</h1>
      {posts.slice((page - 1) * pageSize, page * pageSize).map((post, i) => (
        <Fragment key={post.slug}>
          {i > 0 && <Separator className="my-7" />}
          <article className="flex flex-col gap-3" lang="zh-CN">
            <h2 className="text-[clamp(1.35rem,1.2rem+0.35vw,1.55rem)] leading-snug font-semibold tracking-tight text-pretty">
              <a className="decoration-1 underline-offset-5 hover:underline" href={postUrl(post)}>{post.title}</a>
            </h2>
            <PostInfo post={post} />
            <p className="line-clamp-2 text-[16px] leading-7 text-foreground/80">{post.description}</p>
            <PostTags post={post} />
          </article>
        </Fragment>
      ))}
      {!posts.length && <Empty><EmptyTitle>{t('noResults')}</EmptyTitle></Empty>}
      {totalPages > 1 && (
        <Pagination className="mt-10" aria-label={t('pages')}>
          <PaginationContent>
            {page > 1 && <PaginationItem><PaginationPrevious text={t('prevPage')} aria-label={t('prevPage')} href={listUrl(page - 1)} /></PaginationItem>}
            {Array.from({ length: totalPages }, (_, i) => (
              <PaginationItem key={i}><PaginationLink href={listUrl(i + 1)} isActive={i + 1 === page}>{i + 1}</PaginationLink></PaginationItem>
            ))}
            {page < totalPages && <PaginationItem><PaginationNext text={t('nextPage')} aria-label={t('nextPage')} href={listUrl(page + 1)} /></PaginationItem>}
          </PaginationContent>
        </Pagination>
      )}
    </div>
  )
}

const subscribeToHydration = () => () => {}

export function Archive() {
  const { t } = useI18n()
  const { search } = useLocation()
  // Static HTML shows every year. Read URL filters only after hydration.
  const query = useSyncExternalStore(subscribeToHydration, () => search, () => '')
  const params = new URLSearchParams(query)
  const category = params.get('uncategorized') === 'true' ? '' : params.get('category')
  const tag = params.get('tag')
  const selected = posts.filter(post => (category === null || post.category === category) && (!tag || post.tags.includes(tag)))
  const filters = [category === null ? null : category || t('none'), tag && `#${tag}`].filter(Boolean)
  return (
    <div key={query} className="app-tab-enter flex min-w-0 flex-col gap-6">
      <PageHeader title={t('archive')} />
      {filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <strong className="break-all">{filters.join(' / ')}</strong>
          <Button variant="outline" size="sm" asChild><a href="/archive/"><XIcon data-icon="inline-start" />{t('clear')}</a></Button>
        </div>
      )}
      {!selected.length && <Empty><EmptyTitle>{t('noResults')}</EmptyTitle></Empty>}
      {[...new Set(selected.map(post => post.published.slice(0, 4)))].map(year => (
        <section key={year}>
          <h2 className="mb-3 text-xl font-semibold tabular-nums">{year}</h2>
          {selected.filter(post => post.published.startsWith(year)).map(post => (
            <Fragment key={post.slug}>
              <Separator />
              <a className="group flex items-baseline gap-5 py-4" href={postUrl(post)}>
                <time className="shrink-0 text-sm text-muted-foreground tabular-nums" dateTime={post.published}>{post.published.slice(5)}</time>
                <span className="text-[16px] font-medium underline-offset-4 group-hover:underline">{post.title}</span>
              </a>
            </Fragment>
          ))}
        </section>
      ))}
    </div>
  )
}
