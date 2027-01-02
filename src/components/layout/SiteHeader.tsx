import { useStore } from '@nanostores/react'
import { FoldHorizontalIcon, UnfoldHorizontalIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { LanguageToggle } from '@/components/language-toggle'
import { ThemeToggle } from '@/components/theme-toggle'
import { Search } from '@/components/layout/Search'
import { APP_CONFIG as site, navItems } from '@/config'
import { useHydrated } from '@/hooks/use-hydrated'
import { useI18n } from '@/i18n'
import { activeSection } from '@/lib/blog-urls'
import { cn } from '@/lib/utils'
import { $layoutWidth, $route, toggleLayoutWidth } from '@/stores/app'
import type { Post } from '@/types'

interface SiteHeaderProps {
  posts: Post[]
  initialPath: string
}

export function SiteHeader({ posts, initialPath }: SiteHeaderProps) {
  const { t } = useI18n()
  const hydrated = useHydrated()
  const route = useStore($route)
  const layoutWidth = useStore($layoutWidth)
  const currentLayout = hydrated ? layoutWidth : 'wide'
  const layoutLabel = t(currentLayout === 'wide' ? 'layout.wide' : 'layout.standard')
  const pathname = hydrated ? route.pathname : initialPath
  const active = activeSection(pathname)

  return (
    <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md transition-colors duration-200">
      <div className="app-shell flex h-14 items-center gap-3 lg:gap-4">
        <a
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-base font-semibold tracking-tight"
        >
          <img
            src={site.favicon}
            alt=""
            width={28}
            height={28}
            className="size-7 shrink-0 rounded-lg border object-cover"
          />
          <span className="truncate">{site.name}</span>
        </a>

        <Separator orientation="vertical" className="my-auto hidden h-5 md:block" />

        <nav
          aria-label={t('menu')}
          className="hidden min-w-0 flex-1 items-center justify-center gap-1 md:flex"
        >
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

        <Separator orientation="vertical" className="my-auto hidden h-5 md:block" />

        <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0">
          <Search posts={posts} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-layout-toggle=""
            aria-label={t('layout.toggleAria', { label: layoutLabel })}
            title={t('layout.toggleTitle', { label: layoutLabel })}
            aria-pressed={currentLayout === 'wide'}
            onClick={toggleLayoutWidth}
            className="hidden md:inline-flex"
          >
            {currentLayout === 'wide' ? (
              <FoldHorizontalIcon />
            ) : (
              <UnfoldHorizontalIcon />
            )}
          </Button>
          <div className="hidden md:block">
            <LanguageToggle />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
