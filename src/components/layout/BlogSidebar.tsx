import { useState } from 'react'
import { useStore } from '@nanostores/react'
import {
  ChevronDownIcon,
  MailIcon,
  MessagesSquareIcon,
  RssIcon,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { SmoothHeightBox } from '@/components/layout/SmoothHeightBox'
import { APP_CONFIG as site } from '@/config'
import { useHydrated } from '@/hooks/use-hydrated'
import { useI18n } from '@/i18n'
import { archiveUrl } from '@/lib/blog-urls'
import { cn } from '@/lib/utils'
import { $route } from '@/stores/app'

interface BlogSidebarProps {
  categories: Array<[string, number]>
  tags: Array<[string, number]>
  stats: {
    posts: number
    categories: number
    words: number
  }
  initialPath: string
}

export function BlogSidebar({ categories, tags, stats, initialPath }: BlogSidebarProps) {
  const { t } = useI18n()
  const hydrated = useHydrated()
  const route = useStore($route)
  const [expanded, setExpanded] = useState(false)

  const pathname = hydrated ? route.pathname : initialPath
  const search = hydrated ? route.search : ''
  const params = new URLSearchParams(search)
  const activeCategory =
    params.get('uncategorized') === 'true' ? '' : params.get('category')
  const activeTag = params.get('tag')

  const isCategoryActive = (name: string) =>
    pathname.replace(/\/+$/, '') === '/archive' && activeCategory === name
  const isTagActive = (name: string) =>
    pathname.replace(/\/+$/, '') === '/archive' && activeTag === name

  const formattedWords =
    stats.words >= 1000 ? `${(stats.words / 1000).toFixed(1)}k` : String(stats.words)

  return (
    <TooltipProvider>
      <div className="sticky top-20 flex w-full flex-col gap-5">
        <section className="flex flex-col items-center gap-3.5 text-center">
          <a href="/about/" className="group flex flex-col items-center gap-3 text-center">
            <Avatar className="size-20 rounded-2xl border transition-transform duration-200 group-hover:scale-[1.03]">
              <AvatarImage src={site.avatar} alt={site.author} />
              <AvatarFallback>{site.author[0]}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-xl font-semibold tracking-tight">{site.author}</span>
              <span className="text-xs text-muted-foreground">{site.subtitle}</span>
            </div>
          </a>

          <p lang="zh-CN" className="text-center text-sm leading-relaxed text-muted-foreground">
            {site.bio}
          </p>

          <div className="grid w-full grid-cols-3 gap-2 rounded-xl border bg-card/60 px-3 py-2.5 text-center">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold tabular-nums">{stats.posts}</span>
              <span className="text-[0.6875rem] text-muted-foreground">{t('stats.posts')}</span>
            </div>
            <div className="flex flex-col gap-0.5 border-x">
              <span className="text-sm font-semibold tabular-nums">{stats.categories}</span>
              <span className="text-[0.6875rem] text-muted-foreground">{t('stats.categories')}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold tabular-nums">{formattedWords}</span>
              <span className="text-[0.6875rem] text-muted-foreground">{t('stats.words')}</span>
            </div>
          </div>

          <div className="flex w-full items-center justify-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href={site.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub">
                    <svg data-icon="inline-start" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 .5C5.37.5 0 5.88 0 12.5c0 5.3 3.44 9.8 8.2 11.38.6.11.82-.26.82-.58v-2.24c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.09-.73.09-.73 1.2.08 1.84 1.23 1.84 1.23 1.07 1.83 2.8 1.3 3.49 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.53.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.65.24 2.88.11 3.18.78.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.3c0 .32.22.7.83.58A12 12 0 0 0 24 12.5C24 5.88 18.63.5 12 .5Z" />
                    </svg>
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>GitHub</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href={site.email} aria-label={t('email')}>
                    <MailIcon data-icon="inline-start" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t('email')}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href={site.qq} target="_blank" rel="noopener noreferrer" aria-label={t('qq')}>
                    <MessagesSquareIcon data-icon="inline-start" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t('qq')}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href="/rss.xml" aria-label="RSS">
                    <RssIcon data-icon="inline-start" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>RSS</TooltipContent>
            </Tooltip>
          </div>
        </section>

        <Separator />

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{t('category')}</h2>
          <div className="flex flex-col gap-1">
            {categories.map(([name, count]) => {
              const active = isCategoryActive(name)
              return (
                <a
                  key={name || '__none'}
                  href={archiveUrl('category', name)}
                  className={cn(
                    'group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/75 hover:text-foreground',
                    active &&
                      'bg-surface-selected font-medium text-surface-selected-foreground hover:bg-surface-selected hover:text-surface-selected-foreground',
                  )}
                >
                  <span className="truncate">{name || t('none')}</span>
                  <span
                    className={cn(
                      'inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-full bg-muted/80 px-1.5 text-[0.6875rem] text-muted-foreground tabular-nums transition-colors group-hover:bg-background/70 group-hover:text-foreground',
                      active && 'bg-background/80 text-foreground',
                    )}
                  >
                    {count}
                  </span>
                </a>
              )
            })}
          </div>
        </section>

        <Separator />

        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold">{t('tags')}</h2>
          <SmoothHeightBox>
            <div className="flex flex-wrap gap-1.5">
              {tags.slice(0, expanded ? tags.length : 10).map(([tag]) => {
                const active = isTagActive(tag)
                return (
                  <Badge
                    key={tag}
                    variant={active ? 'default' : 'secondary'}
                    asChild
                    className="h-6"
                  >
                    <a href={archiveUrl('tag', tag)}>{tag}</a>
                  </Badge>
                )
              })}
            </div>
          </SmoothHeightBox>
          {tags.length > 10 && (
            <Button
              size="sm"
              variant="ghost"
              className="-ml-2 w-fit text-muted-foreground"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {t(expanded ? 'less' : 'more')}
              <ChevronDownIcon
                data-icon="inline-end"
                className={cn('transition-transform duration-200', expanded && 'rotate-180')}
              />
            </Button>
          )}
        </section>
      </div>
    </TooltipProvider>
  )
}
