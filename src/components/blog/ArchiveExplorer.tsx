import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { SearchIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Empty, EmptyContent, EmptyTitle } from '@/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Separator } from '@/components/ui/separator'
import { PageHeader } from '@/components/common/PageHeader'
import { SmoothHeightBox } from '@/components/layout/SmoothHeightBox'
import { useI18n } from '@/i18n'
import { postUrl } from '@/lib/blog-urls'
import { syncRouteFromLocation } from '@/stores/app'
import type { Post } from '@/types'

interface ArchiveExplorerProps {
  posts: Post[]
  categories: Array<[string, number]>
  tags: Array<[string, number]>
}

const subscribeSearch = (callback: () => void) => {
  window.addEventListener('popstate', callback)
  window.addEventListener('blog:route-change', callback)
  return () => {
    window.removeEventListener('popstate', callback)
    window.removeEventListener('blog:route-change', callback)
  }
}

const ALL_VALUE = '__all__'
const NONE_VALUE = '__none__'

export function ArchiveExplorer({ posts, categories, tags }: ArchiveExplorerProps) {
  const { t } = useI18n()
  // SSR renders every year unconditionally; read URL query params after hydration.
  const search = useSyncExternalStore(
    subscribeSearch,
    () => window.location.search,
    () => '',
  )
  const [keyword, setKeyword] = useState('')

  const params = new URLSearchParams(search)
  const rawCategory =
    params.get('uncategorized') === 'true' ? '' : params.get('category')
  const rawTag = params.get('tag')

  const categoryValue =
    rawCategory === null ? ALL_VALUE : rawCategory === '' ? NONE_VALUE : rawCategory
  const tagValue = rawTag || ALL_VALUE

  useEffect(() => {
    syncRouteFromLocation()
  }, [search])

  const updateUrlParams = (nextCategory: string, nextTag: string) => {
    const next = new URLSearchParams()
    if (nextCategory === NONE_VALUE) {
      next.set('uncategorized', 'true')
    } else if (nextCategory !== ALL_VALUE) {
      next.set('category', nextCategory)
    }
    if (nextTag !== ALL_VALUE) {
      next.set('tag', nextTag)
    }
    const qs = next.toString()
    const target = qs ? `/archive/?${qs}` : '/archive/'
    window.history.pushState(window.history.state, '', target)
    syncRouteFromLocation()
    window.dispatchEvent(new CustomEvent('blog:route-change'))
  }

  const clearAll = () => {
    setKeyword('')
    updateUrlParams(ALL_VALUE, ALL_VALUE)
  }

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return posts.filter((post) => {
      if (rawCategory !== null && post.category !== rawCategory) return false
      if (rawTag && !post.tags.includes(rawTag)) return false
      if (q) {
        const hay = `${post.title} ${post.category} ${post.tags.join(' ')} ${post.description}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [posts, rawCategory, rawTag, keyword])

  const years = useMemo(
    () => [...new Set(filtered.map((post) => post.published.slice(0, 4)))],
    [filtered],
  )

  const hasFilter = categoryValue !== ALL_VALUE || tagValue !== ALL_VALUE || keyword.trim() !== ''

  const categoryOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('archive.allCategories') },
      ...categories.map(([name, count]) => ({
        value: name || NONE_VALUE,
        label: name || t('none'),
        description: t('archive.postCount', { count }),
      })),
    ],
    [categories, t],
  )

  const tagOptions = useMemo(
    () => [
      { value: ALL_VALUE, label: t('archive.allTags') },
      ...tags.map(([name, count]) => ({
        value: name,
        label: `#${name}`,
        description: t('archive.postCount', { count }),
      })),
    ],
    [tags, t],
  )

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t('archive')}
        actions={
          <Badge variant="secondary" className="tabular-nums">
            {t('archive.postCount', { count: filtered.length })}
          </Badge>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card/55 p-3">
        <InputGroup className="w-full sm:max-w-sm sm:min-w-52 sm:flex-1">
          <InputGroupAddon align="inline-start">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-label={t('filter')}
            placeholder={t('archive.searchPlaceholder')}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </InputGroup>

        <Combobox
          value={categoryValue}
          active={categoryValue !== ALL_VALUE}
          onValueChange={(value) => updateUrlParams(value, tagValue)}
          options={categoryOptions}
          searchable={categoryOptions.length > 6}
          placeholder={t('archive.allCategories')}
          searchPlaceholder={t('common.searchOptions')}
          className="w-full sm:w-44"
          contentClassName="min-w-52"
        />

        <Combobox
          value={tagValue}
          active={tagValue !== ALL_VALUE}
          onValueChange={(value) => updateUrlParams(categoryValue, value)}
          options={tagOptions}
          placeholder={t('archive.allTags')}
          searchPlaceholder={t('common.searchOptions')}
          className="w-full sm:w-44"
          contentClassName="min-w-52"
        />

        {hasFilter && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="ml-auto">
            <XIcon data-icon="inline-start" />
            {t('clear')}
          </Button>
        )}
      </div>

      <SmoothHeightBox clipPadding={false} transitionKey={`${categoryValue}|${tagValue}|${keyword}`}>
        {!filtered.length ? (
          <Empty className="min-h-[30vh]">
            <EmptyTitle>{t('noResults')}</EmptyTitle>
            {hasFilter && (
              <EmptyContent>
                <Button variant="outline" size="sm" onClick={clearAll}>
                  {t('clear')}
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <div className="flex flex-col gap-8">
            {years.map((year) => {
              const yearPosts = filtered.filter((post) => post.published.startsWith(year))
              return (
                <section key={year} className="flex flex-col gap-1">
                  <div className="mb-2 flex items-center gap-2.5">
                    <h2 className="text-xl font-semibold tracking-tight tabular-nums">{year}</h2>
                    <Badge variant="outline" className="tabular-nums">
                      {t('archive.yearCount', { count: yearPosts.length })}
                    </Badge>
                  </div>
                  <div className="flex flex-col">
                    {yearPosts.map((post, idx) => (
                      <Fragment key={post.slug}>
                        {idx > 0 && <Separator className="opacity-65" />}
                        <a
                          href={postUrl(post)}
                          className="group -mx-2.5 flex items-baseline gap-4 rounded-lg px-2.5 py-3.5 transition-colors hover:bg-muted/55"
                        >
                          <time
                            className="shrink-0 text-sm text-muted-foreground tabular-nums"
                            dateTime={post.published}
                          >
                            {post.published.slice(5)}
                          </time>
                          <span className="min-w-0 flex-1 text-base font-medium underline-offset-4 group-hover:underline">
                            {post.title}
                          </span>
                          {post.category && (
                            <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
                              {post.category}
                            </Badge>
                          )}
                        </a>
                      </Fragment>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </SmoothHeightBox>
    </div>
  )
}
