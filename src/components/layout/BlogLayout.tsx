import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { ChevronDownIcon, MailIcon, FolderIcon, TagsIcon, MessagesSquareIcon, RssIcon, SquareTerminalIcon } from 'lucide-react'
import { APP_CONFIG as site, navItems } from '@/config'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import { activeSection, resolvePage, archiveUrl, categories, tags, type Page } from '@/lib/blog'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { SmoothPageHeight } from './SmoothPageHeight'
import { SmoothHeightBox } from './SmoothHeightBox'
import { useTransitionNavigate } from '@/lib/view-transition'
import { useDockItems } from '@/hooks/use-dock-items'
import { ThemeToggle } from '@/components/theme-toggle'
import { LanguageToggle } from '@/components/language-toggle'
import { Search } from './Search'

function Navigation({ path }: { path: string }) {
  const active = activeSection(path)
  const { t } = useI18n()
  return (
    <nav aria-label={t('menu')} className="hidden gap-1 md:flex">
      {navItems.map(({ labelKey: key, to }) => (
        <Button variant={active === key ? 'secondary' : 'ghost'} key={key} asChild>
          <a href={to} aria-current={active === key ? (path === to ? 'page' : 'location') : undefined}>{t(key)}</a>
        </Button>
      ))}
    </nav>
  )
}

function Author() {
  const { t } = useI18n()
  return (
    <section className="flex flex-col gap-3">
      <a href="/about/" className="flex w-fit items-center gap-3 md:flex-col md:items-start md:gap-4">
        <Avatar className="size-14 md:size-22">
          <AvatarImage src={site.avatar} alt="" />
          <AvatarFallback>{site.author[0]}</AvatarFallback>
        </Avatar>
        <span className="text-2xl font-semibold tracking-tight">{site.author}</span>
      </a>
      <p lang="zh-CN" className="text-[15px] leading-relaxed text-muted-foreground">{site.bio}</p>
      <div className="-ml-2 flex gap-1">
        <Button variant="ghost" size="icon" asChild><a href={site.github} aria-label="GitHub" title="GitHub">
          <svg data-icon="inline-start" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .5C5.37.5 0 5.88 0 12.5c0 5.3 3.44 9.8 8.2 11.38.6.11.82-.26.82-.58v-2.24c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.09-.73.09-.73 1.2.08 1.84 1.23 1.84 1.23 1.07 1.83 2.8 1.3 3.49 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.53.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.65.24 2.88.11 3.18.78.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.3c0 .32.22.7.83.58A12 12 0 0 0 24 12.5C24 5.88 18.63.5 12 .5Z"/>
          </svg>
        </a></Button>
        <Button variant="ghost" size="icon" asChild><a href={site.email} aria-label={t('email')} title={t('email')}><MailIcon data-icon="inline-start" /></a></Button>
        <Button variant="ghost" size="icon" asChild><a href={site.qq} aria-label={t('qq')} title={t('qq')}><MessagesSquareIcon data-icon="inline-start" /></a></Button>
        <Button variant="ghost" size="icon" asChild><a href="/rss.xml" aria-label="RSS" title="RSS"><RssIcon data-icon="inline-start" /></a></Button>
      </div>
    </section>
  )
}

function Sidebar() {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  const { open } = useSidebar()
  const navigate = useTransitionNavigate()
  if (!open) return (
    <div className="app-tab-enter flex flex-col items-center gap-4">
      <a href="/about/"><Avatar><AvatarImage src={site.avatar} alt={site.author} /><AvatarFallback>{site.author[0]}</AvatarFallback></Avatar></a>
      {(['category', 'tag'] as const).map(kind => {
        const Icon = kind === 'category' ? FolderIcon : TagsIcon
        const label = t(kind === 'category' ? 'category' : 'tags')
        return (
          <DropdownMenu key={kind}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={label} title={label}><Icon data-icon="inline-start" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start">
              <DropdownMenuGroup>
                {(kind === 'category' ? categories : tags).map(([name, count]) => (
                  <DropdownMenuItem key={name} onSelect={() => navigate(archiveUrl(kind, name))}>
                    {name || t('none')} <span className="ml-auto text-muted-foreground tabular-nums">{count}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      })}
    </div>
  )
  return (
    <div className="app-tab-enter flex w-60 flex-col gap-6">
      <Author />
      <Separator />
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('category')}</h2>
        <div className="-mx-2 flex flex-col gap-1">
          {categories.map(([name, count]) => (
            <a key={name} href={archiveUrl('category', name)} className="flex items-center justify-between rounded-md px-2 py-1.5 text-[15px] hover:bg-muted">
              {name || t('none')}<span className="text-sm text-muted-foreground tabular-nums">{count}</span>
            </a>
          ))}
        </div>
      </section>
      <Separator />
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('tags')}</h2>
        <SmoothHeightBox>
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, expanded ? tags.length : 10).map(([tag]) => (
              <Badge key={tag} variant="secondary" asChild className="h-6"><a href={archiveUrl('tag', tag)}>{tag}</a></Badge>
            ))}
          </div>
        </SmoothHeightBox>
        {tags.length > 10 && (
          <Button size="sm" variant="ghost" className="-ml-2 w-fit" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {t(expanded ? 'less' : 'more')} <ChevronDownIcon data-icon="inline-end" className={cn(expanded && 'rotate-180')} />
          </Button>
        )}
      </section>
    </div>
  )
}

interface LayoutProps {
  path: string
  page: Page
  children: ReactNode
}

export function BlogLayout({ path, page, children }: LayoutProps) {
  const { t } = useI18n()
  const { open } = useSidebar()
  const navigate = useTransitionNavigate()
  const location = useLocation()
  const action = useNavigationType()
  const scrollPositions = useRef(new Map<string, number>())
  const restored = action === 'POP' ? scrollPositions.current.get(location.key) : undefined
  useLayoutEffect(() => {
    const positions = scrollPositions.current
    const key = location.key
    return () => {
      if (positions.size >= 100) positions.delete(positions.keys().next().value!)
      positions.set(key, window.scrollY)
    }
  }, [location.key])

  const items = useDockItems()
  const index = items.findIndex(item => item.to === path)
  const [motion, setMotion] = useState({ path, index, animation: 'app-page-enter' })
  if (motion.path !== path || motion.index !== index) {
    const slide = motion.path !== path && motion.index >= 0 && index >= 0 && index !== motion.index
    const animation = !slide ? 'app-page-enter' : index > motion.index ? 'app-page-slide-from-right' : 'app-page-slide-from-left'
    setMotion({ path, index, animation })
  }

  // Keep real hrefs for pre-rendering, new tabs, downloads and in-page fragments.
  function follow(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
    const url = new URL(link.href)
    if (url.origin !== window.location.origin || resolvePage(url.pathname).kind === 'error') return
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return
    event.preventDefault()
    navigate(url.pathname + url.search + url.hash)
  }

  const list = page.kind === 'home' || page.kind === 'archive'
  return (
    <div onClick={follow} className="flex min-h-svh w-full min-w-0 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <a className="sr-only focus:not-sr-only focus:p-3" href="#content">{t('skip')}</a>
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur transition-colors duration-200">
        <div className="app-shell flex min-h-16 items-center gap-3 lg:gap-5">
          <div className="hidden w-7 shrink-0 md:block">
            {list && <SidebarTrigger aria-label={t('dock.sidebar')} title={t('dock.sidebar')} />}
          </div>
          <a href="/" className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight">
            <SquareTerminalIcon className="size-6 shrink-0" aria-hidden="true" /><span className="truncate">{site.name}</span>
          </a>
          <Navigation path={path} />
          <div className="ml-auto flex items-center gap-1">
            <Search />
            <div className="hidden md:block"><LanguageToggle /></div>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="content" data-page-focus tabIndex={-1} aria-busy={path !== location.pathname} className="app-shell min-w-0 flex-1 py-8 outline-none md:py-12">
        <SmoothPageHeight routeKey={page.kind === 'archive' && path === location.pathname ? path + location.search : path} restoreScroll={restored}>
          <div className={cn(list && 'grid gap-8 md:gap-10 lg:gap-16 xl:gap-20 motion-safe:transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            list && (open ? 'md:grid-cols-[15rem_minmax(0,1fr)]' : 'md:grid-cols-[3rem_minmax(0,1fr)]'))}>
            {list && <aside className="hidden min-w-0 overflow-x-clip md:block"><Sidebar /></aside>}
            <div key={path} className={cn(motion.animation, 'min-w-0')}>{children}</div>
          </div>
        </SmoothPageHeight>
      </main>
      <footer className="app-shell flex flex-wrap items-center gap-x-5 gap-y-2 border-t py-6 text-sm text-muted-foreground">
        <span className="mr-auto">© 2025–{new Date().getUTCFullYear()} {site.author}</span>
        <a className="hover:underline" href="https://beian.miit.gov.cn/">{site.icp}</a>
        <a className="hover:underline" href="/rss.xml">RSS</a>
        <a className="hover:underline" href="/sitemap-index.xml">{t('map')}</a>
      </footer>
    </div>
  )
}
