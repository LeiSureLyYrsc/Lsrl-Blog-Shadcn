import { atom } from 'nanostores'
import { enUS } from '@/i18n/en-US'
import { zhCN, type TranslationDict, type TranslationKey } from '@/i18n/zh-CN'
import type { Locale } from '@/types'

export type ThemeMode = 'light' | 'dark' | 'system'

export interface RouteState {
  pathname: string
  search: string
  hash: string
}

const LOCALE_STORAGE_KEY = 'blog:locale'
const THEME_STORAGE_KEY = 'theme'
const SIDEBAR_COOKIE_NAME = 'sidebar_state'
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

const DICTIONARIES: Record<Locale, TranslationDict> = {
  'zh-CN': zhCN,
  'en-US': enUS,
}

export function translateKey(
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[locale] ?? zhCN
  const template = dict[key] ?? zhCN[key] ?? key
  if (!vars) return template
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    vars[name] !== undefined ? String(vars[name]) : '',
  )
}

export const $locale = atom<Locale>('zh-CN')
export const $theme = atom<ThemeMode>('system')
export const $sidebarOpen = atom<boolean>(true)
export const $mobileMenuOpen = atom<boolean>(false)
export const $searchOpen = atom<boolean>(false)
export const $route = atom<RouteState>({
  pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
  search: typeof window !== 'undefined' ? window.location.search : '',
  hash: typeof window !== 'undefined' ? window.location.hash : '',
})

export function resolveModeIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true
  if (mode === 'light') return false
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  return false
}

export function applyThemeToDom(mode: ThemeMode): void {
  if (typeof document === 'undefined') return
  const isDark = resolveModeIsDark(mode)
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(isDark ? 'dark' : 'light')
  root.style.colorScheme = isDark ? 'dark' : 'light'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) {
    meta.content = mode === 'system' ? 'light dark' : mode
  }
}

export function setThemeMode(mode: ThemeMode): void {
  $theme.set(mode)
  try {
    if (mode === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY)
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, mode)
    }
  } catch {
    // Ignore restricted storage environments.
  }
  applyThemeToDom(mode)
}

export function syncStaticI18n(locale: Locale): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale

  const parseVars = (raw: string | null): Record<string, string | number> | undefined => {
    if (!raw) return undefined
    try {
      return JSON.parse(raw) as Record<string, string | number>
    } catch {
      return undefined
    }
  }

  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = el.dataset.i18n as TranslationKey | undefined
    if (!key) continue
    el.textContent = translateKey(locale, key, parseVars(el.getAttribute('data-i18n-vars')))
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
    const key = el.dataset.i18nAria as TranslationKey | undefined
    if (!key) continue
    el.setAttribute('aria-label', translateKey(locale, key, parseVars(el.getAttribute('data-i18n-vars'))))
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-title]')) {
    const key = el.dataset.i18nTitle as TranslationKey | undefined
    if (!key) continue
    el.setAttribute('title', translateKey(locale, key, parseVars(el.getAttribute('data-i18n-vars'))))
  }
  for (const el of document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')) {
    const key = el.dataset.i18nPlaceholder as TranslationKey | undefined
    if (!key) continue
    el.placeholder = translateKey(locale, key, parseVars(el.getAttribute('data-i18n-vars')))
  }
}

export function setLocale(next: Locale): void {
  $locale.set(next)
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next)
  } catch {
    // Session only.
  }
  syncStaticI18n(next)
}

export function setSidebarOpen(open: boolean): void {
  $sidebarOpen.set(open)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.sidebar = open ? 'expanded' : 'collapsed'
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${open}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; SameSite=Lax`
  }
}

export function toggleSidebar(): void {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    $mobileMenuOpen.set(!$mobileMenuOpen.get())
    return
  }
  setSidebarOpen(!$sidebarOpen.get())
}

export function syncRouteFromLocation(): void {
  if (typeof window === 'undefined') return
  const next: RouteState = {
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  }
  const prev = $route.get()
  if (
    prev.pathname === next.pathname &&
    prev.search === next.search &&
    prev.hash === next.hash
  ) {
    return
  }
  $route.set(next)
}

let initialized = false

export function hydratePersistedStores(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  // 1. Hydrate stored locale
  try {
    const savedLocale = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (savedLocale === 'en-US' || savedLocale === 'zh-CN') {
      $locale.set(savedLocale)
    }
  } catch {
    // Ignore storage error.
  }
  syncStaticI18n($locale.get())

  // 2. Hydrate stored theme & watch OS / cross-tab changes
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      $theme.set(savedTheme)
    } else {
      $theme.set('system')
    }
  } catch {
    $theme.set('system')
  }
  applyThemeToDom($theme.get())

  if (typeof window.matchMedia === 'function') {
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    mql.addEventListener('change', () => {
      if ($theme.get() === 'system') applyThemeToDom('system')
    })
  }

  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      const next =
        event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'system'
      $theme.set(next)
      applyThemeToDom(next)
    } else if (event.key === LOCALE_STORAGE_KEY) {
      const next: Locale = event.newValue === 'en-US' ? 'en-US' : 'zh-CN'
      $locale.set(next)
      syncStaticI18n(next)
    }
  })

  // 3. Hydrate sidebar cookie state
  const match = document.cookie.match(/(?:^|;\s*)sidebar_state=(true|false)/)
  const open = match ? match[1] === 'true' : true
  $sidebarOpen.set(open)
  document.documentElement.dataset.sidebar = open ? 'expanded' : 'collapsed'

  // 4. Sync initial route
  syncRouteFromLocation()
}

export const initAppStores = hydratePersistedStores
