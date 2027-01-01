import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { SidebarProvider } from '@/components/ui/sidebar'
import { TaskProgressProvider } from '@/context/task-progress'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { TopLoadingBar } from '@/components/layout/TopLoadingBar'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { pageLoading } from '@/lib/page-loading'
import { ThemeProvider } from '@/components/theme-provider'
import { I18nProvider, useI18n, translate } from '@/i18n'
import { BlogLayout } from '@/components/layout/BlogLayout'
import { Empty, EmptyTitle } from '@/components/ui/empty'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Archive, Home } from '@/pages/Index'
import { APP_CONFIG as site } from '@/config'
import { articleSchema, resolvePage, type Page } from '@/lib/blog'

const documents = import.meta.glob<{ default: { markdown: string } }>('./generated/pages/**/*.json')

export function titleFor(page: Page) {
  if (page.kind === 'home' && page.page === 1) return site.name
  const title = page.kind === 'post' ? page.post.title
    : page.kind === 'home' ? `${translate('zh-CN', 'home')} ${page.page}`
    : translate('zh-CN', page.kind === 'section' ? page.section : page.kind)
  return `${title} - ${site.name}`
}

function NotFound() {
  const { t } = useI18n()
  return (
    <Empty className="min-h-[50vh]">
      <EmptyTitle>404　{t('error')}</EmptyTitle>
      <Button variant="outline" asChild><a href="/">{t('back')}</a></Button>
    </Empty>
  )
}

function LoadFailure() {
  const { t } = useI18n()
  return <Alert variant="destructive"><AlertDescription>{t('failed')} <Button variant="outline" onClick={() => window.location.reload()}>{t('retry')}</Button></AlertDescription></Alert>
}

interface RenderedPage {
  path: string
  page: Page
  content: ReactNode
}

async function loadPage(path: string): Promise<RenderedPage> {
  const page = resolvePage(path)
  if (page.kind === 'home') return { path, page, content: <Home page={page.page} /> }
  if (page.kind === 'archive') return { path, page, content: <Archive /> }
  if (page.kind === 'error') return { path, page, content: <NotFound /> }
  const [{ Reader }, document] = await Promise.all([
    import('@/pages/Reader'),
    documents[`./generated/pages/${page.key}.json`](),
  ])
  return { path, page, content: <Reader page={page} markdown={document.default.markdown} /> }
}

function failure(path: string): RenderedPage {
  return { path, page: resolvePage(path), content: <LoadFailure /> }
}

function App({ initial }: { initial: RenderedPage }) {
  const { pathname } = useLocation()
  const [current, setCurrent] = useState(initial)
  useLayoutEffect(() => {
    if (pathname === current.path) return
    // Keep the shell and last page mounted until the new Markdown chunk is ready.
    let cancelled = false
    pageLoading.start()
    loadPage(pathname).then(next => {
      if (!cancelled) setCurrent(next)
    }).catch(error => {
      if (cancelled) return
      console.error(error)
      setCurrent(failure(pathname))
    })
    return () => { cancelled = true; pageLoading.done() }
  }, [pathname, current.path])

  useEffect(() => {
    document.title = titleFor(current.page)
    const post = current.page.kind === 'post' ? current.page.post : undefined
    const description = post?.description || site.bio
    const url = site.url + current.path
    document.querySelector('link[rel=canonical]')?.setAttribute('href', url)
    document.querySelector('meta[name=description]')?.setAttribute('content', description)
    const values = { title: document.title, description, url,
      type: post ? 'article' : 'website', image: new URL(post?.image || site.avatar, site.url).href }
    for (const [key, value] of Object.entries(values)) {
      document.querySelector(`meta[property="og:${key}"]`)?.setAttribute('content', value)
    }
    document.querySelector('script[type="application/ld+json"]')?.remove()
    if (post) {
      const schema = document.createElement('script')
      schema.type = 'application/ld+json'
      schema.textContent = JSON.stringify(articleSchema(post))
      document.head.appendChild(schema)
    }
  }, [current])

  return (
    <ThemeProvider>
      <I18nProvider>
        <TooltipProvider>
          <SidebarProvider className="flex-col">
            <TaskProgressProvider>
              <TopLoadingBar />
              <BlogLayout page={current.page} path={current.path}>{current.content}</BlogLayout>
              <MobileBottomNav />
              <div className="pointer-events-none fixed inset-x-0 top-16 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-60 p-4 md:bottom-0">
                <div data-page-toaster="" className="relative size-full">
                  <Toaster position={site.toastPosition} closeButton richColors offset={0} mobileOffset={0} />
                </div>
              </div>
            </TaskProgressProvider>
          </SidebarProvider>
        </TooltipProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}

export function loadFailure(path: string) {
  return <App initial={failure(path)} />
}

export async function createPage(path: string) {
  return <App initial={await loadPage(path)} />
}
