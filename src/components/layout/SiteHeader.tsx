import { useStore } from '@nanostores/react'
import { PanelLeftCloseIcon, PanelLeftOpenIcon, SquareTerminalIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { LanguageToggle } from '@/components/language-toggle'
import { ThemeToggle } from '@/components/theme-toggle'
import { Search } from '@/components/layout/Search'
import { APP_CONFIG as site, navItems } from '@/config'
import { useHydrated } from '@/hooks/use-hydrated'
import { useI18n } from '@/i18n'
import { activeSection, isListPath } from '@/lib/blog-urls'
import { cn } from '@/lib/utils'
import { $route, $sidebarOpen, toggleSidebar } from '@/stores/app'
import type { Post } from '@/types'

interface SiteHeaderProps {
  posts: Post[]
  initialPath: string
}

export function SiteHeader({ posts, initialPath }: SiteHeaderProps) {
  const { t } = useI18n()
  const hydrated = useHydrated()
  const route = useStore($route)
  const sidebarOpen = useStore($sidebarOpen)
  const isSidebarOpen = hydrated ? sidebarOpen : true
  const pathname = hydrated ? route.pathname : initialPath
  const active = activeSection(pathname)
  const showSidebarToggle = isListPath(pathname)

  return (
    <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md transition-colors duration-200">
      <div className="app-shell flex h-14 items-center gap-2.5 lg:gap-4">
        {showSidebarToggle && (
          <div className="hidden items-center gap-2 md:flex">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('dock.sidebar')}
              title={t('dock.sidebar')}
              aria-expanded={isSidebarOpen}
              onClick={toggleSidebar}
            >
              {isSidebarOpen ? (
                <PanelLeftCloseIcon data-icon="inline-start" />
              ) : (
                <PanelLeftOpenIcon data-icon="inline-start" />
              )}
            </Button>
            <Separator orientation="vertical" className="h-5" />
          </div>
        )}

        <a
          href="/"
          className="flex min-w-0 items-center gap-2.5 text-base font-semibold tracking-tight"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <SquareTerminalIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="truncate">{site.name}</span>
        </a>

        <nav aria-label={t('menu')} className="ml-2 hidden items-center gap-1 md:flex">
          {navItems.map(({ labelKey: key, to }) => {
            const isActive = active === key
            return (
              <Button
                key={key}
                variant="ghost"
                size="sm"
                asChild
                className={cn(
                  'h-8 px-3 text-muted-foreground hover:text-foreground',
                  isActive &&
                    'bg-surface-selected font-medium text-surface-selected-foreground hover:bg-surface-selected hover:text-surface-selected-foreground',
                )}
              >
                <a
                  href={to}
                  aria-current={
                    isActive ? (pathname === to ? 'page' : 'location') : undefined
                  }
                >
                  {t(key)}
                </a>
              </Button>
            )
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Search posts={posts} />
          <div className="hidden md:block">
            <LanguageToggle />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
