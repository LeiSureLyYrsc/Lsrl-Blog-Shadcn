import { useEffect, useState } from 'react'
import { useStore } from '@nanostores/react'
import {
  LanguagesIcon,
  RssIcon,
  SearchIcon,
  SunMoonIcon,
} from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { LoadingOverlay } from '@/components/common/LoadingOverlay'
import { navItems } from '@/config'
import { useI18n } from '@/i18n'
import { postUrl } from '@/lib/blog-urls'
import { runThemeTransition, useTransitionNavigate } from '@/lib/view-transition'
import {
  $searchOpen,
  $theme,
  resolveModeIsDark,
  setThemeMode,
} from '@/stores/app'
import type { Post } from '@/types'

function extractSnippet(text: string | undefined, terms: string[]): string | null {
  if (!text) return null
  const active = terms.filter(Boolean)
  if (!active.length) return null
  const lower = text.toLowerCase()
  const idx = active.map((term) => lower.indexOf(term)).find((pos) => pos >= 0)
  if (idx === undefined || idx < 0) return null
  const start = Math.max(0, idx - 22)
  const end = Math.min(text.length, idx + 76)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < text.length ? '…' : ''
  return `${prefix}${text.slice(start, end).trim()}${suffix}`
}

export function Search({ posts }: { posts: Post[] }) {
  const { locale, setLocale, t } = useI18n()
  const open = useStore($searchOpen)
  const theme = useStore($theme)
  const navigate = useTransitionNavigate()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<Record<string, string>>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    if (index || failed) return
    let cancelled = false
    fetch('/search-index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<Record<string, string>>
      })
      .then((data) => {
        if (!cancelled) setIndex(data)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [open, index, failed])

  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shortcuts = navItems.filter(({ labelKey, to }) => {
    const label = `${t(labelKey)} ${labelKey} ${to}`.toLowerCase()
    return terms.every((term) => label.includes(term))
  })

  const go = (to: string) => {
    $searchOpen.set(false)
    navigate(to)
  }

  const hits = open
    ? posts
        .filter((post) => {
          if (!terms.length) return true
          const text = [post.title, post.category, ...post.tags, index?.[post.slug]]
            .join(' ')
            .toLowerCase()
          return terms.every((term) => text.includes(term))
        })
        .sort(
          (a, b) =>
            Number(terms.every((term) => b.title.toLowerCase().includes(term))) -
            Number(terms.every((term) => a.title.toLowerCase().includes(term))),
        )
    : []

  const cycleTheme = () => {
    $searchOpen.set(false)
    const order = ['light', 'dark', 'system'] as const
    const next = order[(order.indexOf(theme) + 1) % order.length]
    runThemeTransition(() => setThemeMode(next), {
      nextIsDark: resolveModeIsDark(next),
    })
  }

  const toggleLanguage = () => {
    $searchOpen.set(false)
    setLocale(locale === 'zh-CN' ? 'en-US' : 'zh-CN')
  }

  return (
    <Sheet open={open} onOpenChange={(next) => $searchOpen.set(next)}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={t('search')}
          aria-keyshortcuts="Control+k Meta+k"
          className="h-9 px-2.5 xl:w-52 xl:justify-between xl:gap-2"
        >
          <SearchIcon data-icon="inline-start" />
          <span className="hidden flex-1 text-left text-muted-foreground xl:block">
            {t('search')}
          </span>
          <Badge variant="secondary" className="hidden font-mono text-[0.6875rem] xl:inline-flex">
            ⌘K
          </Badge>
        </Button>
      </SheetTrigger>
      <SheetContent size="md" className="flex flex-col gap-0 p-0">
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle>{t('search')}</SheetTitle>
          <SheetDescription>{t('search.description')}</SheetDescription>
        </SheetHeader>
        <Command shouldFilter={false} className="min-h-0 flex-1 rounded-none!">
          <CommandInput
            placeholder={t('searchHint')}
            aria-label={t('searchHint')}
            value={query}
            onValueChange={setQuery}
          />
          {failed ? (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertDescription className="flex items-center justify-between gap-2">
                  <span>{t('failed')}</span>
                  <Button variant="outline" size="sm" onClick={() => setFailed(false)}>
                    {t('retry')}
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          ) : !index ? (
            <LoadingOverlay loading label={t('loading')}>
              <div className="min-h-40" />
            </LoadingOverlay>
          ) : (
            <CommandList className="max-h-none flex-1 p-1.5">
              <CommandEmpty>{t('noResults')}</CommandEmpty>
              {shortcuts.length > 0 && (
                <CommandGroup heading={t('quickNav')}>
                  {shortcuts.map(({ to, labelKey, icon: Icon }) => (
                    <CommandItem key={to} value={to} onSelect={() => go(to)} className="min-h-10">
                      <Icon aria-hidden="true" />
                      <span>{t(labelKey)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {hits.length > 0 && (
                <CommandGroup heading={t('all')}>
                  {hits.map((post) => {
                    const snippet = terms.length > 0 ? extractSnippet(index[post.slug], terms) : null
                    return (
                      <CommandItem
                        key={post.slug}
                        value={post.slug}
                        onSelect={() => go(postUrl(post))}
                        className="items-start py-2.5"
                      >
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium">{post.title}</span>
                            {post.category && (
                              <Badge variant="secondary" className="shrink-0">
                                {post.category}
                              </Badge>
                            )}
                          </div>
                          {snippet && (
                            <span className="line-clamp-1 text-xs text-muted-foreground">
                              {snippet}
                            </span>
                          )}
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {post.published}
                          </span>
                        </div>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              )}
              <CommandSeparator className="my-1" />
              <CommandGroup heading={t('search.actions')}>
                <CommandItem value="__action_theme" onSelect={cycleTheme} className="min-h-10">
                  <SunMoonIcon aria-hidden="true" />
                  <span>{t('search.toggleTheme')}</span>
                </CommandItem>
                <CommandItem value="__action_lang" onSelect={toggleLanguage} className="min-h-10">
                  <LanguagesIcon aria-hidden="true" />
                  <span>{t('search.toggleLang')}</span>
                </CommandItem>
                <CommandItem
                  value="__action_rss"
                  onSelect={() => {
                    $searchOpen.set(false)
                    window.location.href = '/rss.xml'
                  }}
                  className="min-h-10"
                >
                  <RssIcon aria-hidden="true" />
                  <span>{t('search.openRss')}</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          )}
        </Command>
      </SheetContent>
    </Sheet>
  )
}
