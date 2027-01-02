import { useCallback, useEffect } from 'react'
import { useStore } from '@nanostores/react'
import { useHydrated } from '@/hooks/use-hydrated'
import { $route, syncRouteFromLocation } from '@/stores/app'

interface UseHashTabOptions<T extends readonly string[]> {
  aliases?: Partial<Record<string, T[number]>>
  replace?: boolean
}

function decodeHash(hash: string): string {
  const raw = hash.replace(/^#/, '').trim()
  if (!raw) return ''
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw
  }
}

export function useHashTab<const T extends readonly string[]>(
  validTabs: T,
  defaultTab: T[number],
  options?: UseHashTabOptions<T>,
) {
  const hydrated = useHydrated()
  const route = useStore($route)
  const hash = hydrated ? route.hash : ''
  const rawHash = decodeHash(hash)
  const aliases = options?.aliases
  const replace = options?.replace ?? false

  const isExact = (validTabs as readonly string[]).includes(rawHash)
  const aliasTarget = !isExact && rawHash && aliases ? aliases[rawHash] : undefined
  const activeTab: T[number] = isExact
    ? (rawHash as T[number])
    : aliasTarget && (validTabs as readonly string[]).includes(aliasTarget)
      ? aliasTarget
      : defaultTab

  useEffect(() => {
    const onHashChange = () => syncRouteFromLocation()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (!aliasTarget || typeof window === 'undefined') return
    const nextHash = `#${aliasTarget}`
    if (window.location.hash === nextHash) return
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}${nextHash}`,
    )
    syncRouteFromLocation()
  }, [aliasTarget, hash])

  const setActiveTab = useCallback(
    (next: string) => {
      if (typeof window === 'undefined') return
      if (!(validTabs as readonly string[]).includes(next)) return
      const nextHash = `#${next}`
      if (window.location.hash === nextHash) return
      const target = `${window.location.pathname}${window.location.search}${nextHash}`
      if (replace) {
        window.history.replaceState(window.history.state, '', target)
      } else {
        window.history.pushState(window.history.state, '', target)
      }
      syncRouteFromLocation()
    },
    [replace, validTabs],
  )

  return [activeTab, setActiveTab] as const
}
