import { useCallback } from 'react'
import { flushSync } from 'react-dom'
import { navigate as astroNavigate } from 'astro:transitions/client'
import { syncRouteFromLocation } from '@/stores/app'

interface ViewTransitionOptions {
  rootClass?: string
  onFinished?: () => void
}

export const PAGE_LEAVE_DURATION_MS = 140
let stageLeaveTimer: number | null = null

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function transitionStageToTop(applyUpdate: () => void): void {
  if (typeof document === 'undefined') return
  if (stageLeaveTimer !== null) {
    window.clearTimeout(stageLeaveTimer)
    stageLeaveTimer = null
  }
  const stage = document.querySelector<HTMLElement>('[data-page-stage]')
  if (!stage || prefersReducedMotion()) {
    applyUpdate()
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    return
  }

  stage.classList.add('app-page-leave')
  stageLeaveTimer = window.setTimeout(() => {
    stageLeaveTimer = null
    applyUpdate()
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    stage.classList.remove('app-page-leave', 'app-page-enter')
    void stage.offsetWidth
    stage.classList.add('app-page-enter')
  }, PAGE_LEAVE_DURATION_MS)
}

export function runViewTransition(
  update: () => void,
  options?: ViewTransitionOptions,
): void {
  const doc = typeof document !== 'undefined' ? document : null
  const startVT = doc?.startViewTransition

  if (!doc || typeof startVT !== 'function' || prefersReducedMotion()) {
    update()
    options?.onFinished?.()
    return
  }

  const root = doc.documentElement
  if (options?.rootClass) {
    root.classList.add(options.rootClass)
  }

  try {
    const transition = startVT.call(doc, () => {
      flushSync(update)
    })
    transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (options?.rootClass) {
          root.classList.remove(options.rootClass)
        }
        options?.onFinished?.()
      })
  } catch {
    if (options?.rootClass) {
      root.classList.remove(options.rootClass)
    }
    update()
    options?.onFinished?.()
  }
}

export interface ThemeTransitionOptions {
  nextIsDark: boolean
  origin?: { x: number; y: number }
  durationMs?: number
  onFinished?: () => void
}

interface ActiveViewTransition {
  ready: Promise<void>
  finished: Promise<void>
  skipTransition?: () => void
}

let activeThemeTransition: ActiveViewTransition | null = null
let activeThemeAnimations: Animation[] = []
let themeTransitionSeq = 0

function cancelThemeAnimations(): void {
  for (const anim of activeThemeAnimations) {
    try {
      anim.cancel()
    } catch {
      // Ignore already-cancelled animations
    }
  }
  activeThemeAnimations = []
}

function syncDomTheme(isDark: boolean): void {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(isDark ? 'dark' : 'light')
  root.style.colorScheme = isDark ? 'dark' : 'light'
}

export function runThemeTransition(
  applyTheme: () => void,
  options: ThemeTransitionOptions,
): void {
  const doc = typeof document !== 'undefined' ? document : null
  const startVT = doc?.startViewTransition

  if (!doc) {
    applyTheme()
    options.onFinished?.()
    return
  }

  const root = doc.documentElement
  const currentIsDark = root.classList.contains('dark')

  if (
    typeof startVT !== 'function' ||
    prefersReducedMotion() ||
    currentIsDark === options.nextIsDark
  ) {
    syncDomTheme(options.nextIsDark)
    applyTheme()
    options.onFinished?.()
    return
  }

  if (activeThemeTransition) {
    try {
      activeThemeTransition.skipTransition?.()
    } catch {
      // Ignore already-finished transitions
    }
    activeThemeTransition = null
  }
  cancelThemeAnimations()

  const seq = ++themeTransitionSeq
  root.classList.remove('app-theme-transition')
  root.style.setProperty('--vt-old-z', options.nextIsDark ? '1' : '2')
  root.style.setProperty('--vt-new-z', options.nextIsDark ? '2' : '1')
  root.classList.add('app-theme-transition')

  try {
    const transition = startVT.call(doc, () => {
      syncDomTheme(options.nextIsDark)
      flushSync(applyTheme)
    }) as ActiveViewTransition

    activeThemeTransition = transition

    transition.ready
      .then(() => {
        if (seq !== themeTransitionSeq) return
        const x = options.origin?.x ?? window.innerWidth / 2
        const y = options.origin?.y ?? window.innerHeight / 2
        const maxRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        )
        const duration = options.durationMs ?? 520
        const clipPath = [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ]
        const anim = root.animate(
          {
            clipPath: options.nextIsDark ? clipPath : [...clipPath].reverse(),
          },
          {
            duration,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'both',
            pseudoElement: options.nextIsDark
              ? '::view-transition-new(root)'
              : '::view-transition-old(root)',
          },
        )
        activeThemeAnimations.push(anim)
      })
      .catch(() => undefined)

    transition.finished
      .catch(() => undefined)
      .finally(() => {
        if (seq !== themeTransitionSeq) return
        activeThemeTransition = null
        cancelThemeAnimations()
        root.classList.remove('app-theme-transition')
        root.style.removeProperty('--vt-old-z')
        root.style.removeProperty('--vt-new-z')
        options.onFinished?.()
      })
  } catch {
    if (seq === themeTransitionSeq) {
      activeThemeTransition = null
      cancelThemeAnimations()
      root.classList.remove('app-theme-transition')
      root.style.removeProperty('--vt-old-z')
      root.style.removeProperty('--vt-new-z')
    }
    syncDomTheme(options.nextIsDark)
    applyTheme()
    options.onFinished?.()
  }
}

export function navigateClient(to: string, options?: { history?: 'push' | 'replace' }): void {
  if (typeof window === 'undefined') return
  const target = new URL(to, window.location.origin)
  if (target.origin !== window.location.origin) {
    window.location.href = target.href
    return
  }

  // Same exact route (no hash): smoothly scroll to top without reloading.
  if (
    target.pathname === window.location.pathname &&
    target.search === window.location.search &&
    !target.hash
  ) {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
    return
  }

  // Same-path query update (e.g., archive filters): fade out, update URL/store, scroll top, fade in.
  if (
    target.pathname === window.location.pathname &&
    target.pathname.replace(/\/+$/, '') === '/archive'
  ) {
    if (target.search !== window.location.search || target.hash !== window.location.hash) {
      const method = options?.history === 'replace' ? 'replaceState' : 'pushState'
      transitionStageToTop(() => {
        window.history[method](
          window.history.state,
          '',
          target.pathname + target.search + target.hash,
        )
        syncRouteFromLocation()
        window.dispatchEvent(new CustomEvent('blog:route-change'))
      })
    }
    return
  }

  if (
    target.pathname === window.location.pathname &&
    target.search === window.location.search &&
    target.hash
  ) {
    try {
      const id = decodeURIComponent(target.hash.slice(1))
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    } catch {
      // Ignore invalid fragments.
    }
    window.history.pushState(window.history.state, '', target.pathname + target.search + target.hash)
    syncRouteFromLocation()
    return
  }

  void astroNavigate(target.pathname + target.search + target.hash, {
    history: options?.history ?? 'push',
  }).then(() => {
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-page-focus]')?.focus({ preventScroll: true })
    })
  })
}

export function useTransitionNavigate() {
  return useCallback((to: string, options?: { history?: 'push' | 'replace' }) => {
    navigateClient(to, options)
  }, [])
}
