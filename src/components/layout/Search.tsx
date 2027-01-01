import { useEffect, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { posts, postUrl } from '@/lib/blog'
import { navItems } from '@/config'
import { useI18n } from '@/i18n'
import { useTransitionNavigate } from '@/lib/view-transition'
import { LoadingOverlay } from '@/components/common/LoadingOverlay'

export function Search() {
  const { t } = useI18n()
  const navigate = useTransitionNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<Record<string, string>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(current => !current)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    if (!open) { setQuery(''); return }
    if (index || failed) return
    import('@/generated/search.json').then(data => setIndex(data.default)).catch(() => setFailed(true))
  }, [open, index, failed])

  const terms = query.trim().toLowerCase().split(/\s+/)
  const shortcuts = navItems.filter(({ labelKey, to }) => {
    const label = `${t(labelKey)} ${labelKey} ${to}`.toLowerCase()
    return terms.every(term => label.includes(term))
  })
  function go(to: string) {
    setOpen(false)
    navigate(to)
  }

  const hits = open ? posts.filter(post => {
    const text = [post.title, post.category, ...post.tags, index?.[post.slug]].join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
  }).sort((a, b) => Number(terms.every(term => b.title.toLowerCase().includes(term)))
    - Number(terms.every(term => a.title.toLowerCase().includes(term)))) : []
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" aria-label={t('search')} className="xl:w-50 xl:justify-between" aria-keyshortcuts="Control+k Meta+k">
          <SearchIcon data-icon="inline-start" />
          <span className="hidden flex-1 text-left text-muted-foreground xl:block">{t('search')}</span>
          <kbd className="hidden rounded border bg-muted px-1 font-sans text-xs text-muted-foreground xl:block">Ctrl K</kbd>
        </Button>
      </SheetTrigger>
      <SheetContent size="md" aria-describedby={undefined}>
        <SheetHeader><SheetTitle>{t('search')}</SheetTitle></SheetHeader>
        <Command shouldFilter={false} className="min-h-0 flex-1 px-3 pb-4">
          <CommandInput placeholder={t('searchHint')} aria-label={t('searchHint')} value={query} onValueChange={setQuery} />
          {failed ? (
            <Alert variant="destructive">
              <AlertDescription>{t('failed')} <Button variant="outline" onClick={() => setFailed(false)}>{t('retry')}</Button></AlertDescription>
            </Alert>
          ) : !index ? (
            <LoadingOverlay loading label={t('loading')}>{null}</LoadingOverlay>
          ) : (
            <CommandList className="mt-2 max-h-none">
              <CommandEmpty>{t('noResults')}</CommandEmpty>
              {shortcuts.length > 0 && <CommandGroup heading={t('quickNav')}>
                {shortcuts.map(({ to, labelKey, icon: Icon }) => (
                  <CommandItem key={to} value={to} onSelect={() => go(to)} className="min-h-10">
                    <Icon aria-hidden />{t(labelKey)}
                  </CommandItem>
                ))}
              </CommandGroup>}
              {hits.length > 0 && <CommandGroup heading={t('all')}>
                {hits.map(post => (
                  <CommandItem key={post.slug} value={post.slug} onSelect={() => go(postUrl(post))} className="py-3">
                    <div className="flex flex-col gap-1">
                      <span className="font-medium">{post.title}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{post.published}　{post.category}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>}
            </CommandList>
          )}
        </Command>
      </SheetContent>
    </Sheet>
  )
}
