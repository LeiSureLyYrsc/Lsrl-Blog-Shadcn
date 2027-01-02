import { toast } from 'sonner'
import { APP_CONFIG, dockItems } from '@/config'
import { copyText } from '@/lib/clipboard'
import { resolveDockIndex } from '@/lib/blog-urls'
import { pageLoading } from '@/lib/page-loading'
import {
  navigateClient,
  PAGE_LEAVE_DURATION_MS,
  prefersReducedMotion,
} from '@/lib/view-transition'
import {
  $locale,
  $mobileMenuOpen,
  $searchOpen,
  hydratePersistedStores,
  syncRouteFromLocation,
  syncStaticI18n,
  translateKey,
} from '@/stores/app'

let prevDockIndex = -1
let nextAnimation = 'app-page-enter'
let isTraverseNavigation = false
let tocCleanup: (() => void) | null = null
let topBtnCleanup: (() => void) | null = null

function getDockPaths(): string[] {
  const isWide =
    typeof window !== 'undefined' &&
    window.matchMedia(`(min-width: ${APP_CONFIG.mobileNav.wideBreakpointPx}px)`).matches
  return dockItems(isWide).map((item) => item.to)
}

function initTocSpy(): void {
  tocCleanup?.()
  tocCleanup = null

  const navs = Array.from(document.querySelectorAll<HTMLElement>('[data-toc-nav]'))
  if (!navs.length) return

  const links = navs.flatMap((nav) =>
    Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')),
  )
  const ids = [...new Set(links.map((a) => decodeURIComponent(a.getAttribute('href')!.slice(1))))]
  const headings = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el))
  if (!headings.length) return

  const update = () => {
    const active = headings.filter((el) => el.getBoundingClientRect().top <= 128).at(-1) ?? headings[0]
    const activeId = active.id
    for (const link of links) {
      const hrefId = decodeURIComponent(link.getAttribute('href')!.slice(1))
      const isActive = hrefId === activeId
      link.toggleAttribute('data-active', isActive)
      if (isActive) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }

  update()
  window.addEventListener('scroll', update, { passive: true })
  tocCleanup = () => window.removeEventListener('scroll', update)
}

function initBackToTop(): void {
  topBtnCleanup?.()
  topBtnCleanup = null

  const btn = document.querySelector<HTMLButtonElement>('[data-back-to-top]')
  if (!btn) return

  const sync = () => {
    const visible = window.scrollY > 360
    btn.dataset.visible = visible ? 'true' : 'false'
    btn.tabIndex = visible ? 0 : -1
  }

  const onClick = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
  }

  sync()
  window.addEventListener('scroll', sync, { passive: true })
  btn.addEventListener('click', onClick)
  topBtnCleanup = () => {
    window.removeEventListener('scroll', sync)
    btn.removeEventListener('click', onClick)
  }
}

function handleSameRouteClick(event: MouseEvent): void {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }

  const targetEl = event.target instanceof Element ? event.target : null
  const anchor = targetEl?.closest<HTMLAnchorElement>('a[href]')
  if (
    !anchor ||
    anchor.hasAttribute('download') ||
    anchor.hasAttribute('data-astro-reload') ||
    (anchor.target && anchor.target !== '_self')
  ) {
    return
  }

  let url: URL
  try {
    url = new URL(anchor.href, window.location.href)
  } catch {
    return
  }
  if (url.origin !== window.location.origin) return
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return

  if (
    url.pathname === window.location.pathname &&
    url.search === window.location.search &&
    !url.hash
  ) {
    event.preventDefault()
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    })
    return
  }

  if (
    url.pathname === window.location.pathname &&
    url.pathname.replace(/\/+$/, '') === '/archive' &&
    url.search !== window.location.search
  ) {
    event.preventDefault()
    navigateClient(url.pathname + url.search + url.hash)
  }
}

function handleDocumentClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return

  const copyBtn = target.closest<HTMLButtonElement>('[data-code-copy]')
  if (!copyBtn) return

  const block = copyBtn.closest('[data-slot="code-block"]')
  const codeEl = block?.querySelector('pre code') ?? block?.querySelector('pre')
  const raw = codeEl?.textContent ?? ''
  if (!raw) return

  const locale = $locale.get()
  void copyText(raw).then((ok) => {
    if (!ok) {
      toast.error(translateKey(locale, 'markdown.copyFailed'))
      return
    }
    copyBtn.dataset.copied = 'true'
    copyBtn.setAttribute('aria-label', translateKey(locale, 'markdown.copied'))
    const prevTimer = Number(copyBtn.dataset.copyTimer || 0)
    if (prevTimer) window.clearTimeout(prevTimer)
    const timer = window.setTimeout(() => {
      delete copyBtn.dataset.copied
      copyBtn.setAttribute('aria-label', translateKey($locale.get(), 'markdown.copy'))
      delete copyBtn.dataset.copyTimer
    }, 2000)
    copyBtn.dataset.copyTimer = String(timer)
  })
}

function handleKeydown(event: KeyboardEvent): void {
  if (!(event.metaKey || event.ctrlKey)) return
  if (event.key.toLowerCase() === 'k') {
    event.preventDefault()
    $searchOpen.set(!$searchOpen.get())
  }
}

function bootRouterBridge(): void {
  // Do NOT mutate persisted Nano Stores synchronously before React hydrates SSR islands.
  initTocSpy()
  initBackToTop()

  if ((window as unknown as Record<string, boolean>).__lsrlBridgeMounted) return
  ;(window as unknown as Record<string, boolean>).__lsrlBridgeMounted = true

  window.addEventListener('keydown', handleKeydown)
  document.addEventListener('click', handleSameRouteClick, true)
  document.addEventListener('click', handleDocumentClick)

  window.addEventListener('popstate', () => {
    isTraverseNavigation = true
    syncRouteFromLocation()
    window.dispatchEvent(new CustomEvent('blog:route-change'))
  })

  document.addEventListener('astro:before-preparation', (event) => {
    const ev = event as Event & {
      to: URL
      navigationType?: string
      loader: () => Promise<void>
      signal?: AbortSignal
    }
    pageLoading.start()
    $mobileMenuOpen.set(false)

    const dockPaths = getDockPaths()
    prevDockIndex = resolveDockIndex(window.location.pathname, dockPaths)
    const nextDockIndex = resolveDockIndex(ev.to.pathname, dockPaths)

    if (prevDockIndex >= 0 && nextDockIndex >= 0 && prevDockIndex !== nextDockIndex) {
      nextAnimation =
        nextDockIndex > prevDockIndex
          ? 'app-page-slide-from-right'
          : 'app-page-slide-from-left'
    } else {
      nextAnimation = 'app-page-enter'
    }

    isTraverseNavigation = ev.navigationType === 'traverse'

    if (prefersReducedMotion() || ev.to.pathname.endsWith('.xml')) return

    const originalLoader = ev.loader
    ev.loader = async () => {
      const stage = document.querySelector<HTMLElement>('[data-page-stage]')
      let timerId: number | null = null
      let onAbort: (() => void) | null = null

      const leavePromise = new Promise<void>((resolve) => {
        if (!stage) {
          resolve()
          return
        }
        stage.classList.add('app-page-leave')
        onAbort = () => {
          if (timerId !== null) window.clearTimeout(timerId)
          stage.classList.remove('app-page-leave')
          resolve()
        }
        ev.signal?.addEventListener('abort', onAbort, { once: true })
        timerId = window.setTimeout(() => {
          timerId = null
          resolve()
        }, PAGE_LEAVE_DURATION_MS)
      })

      try {
        await Promise.all([originalLoader(), leavePromise])
      } finally {
        if (timerId !== null) window.clearTimeout(timerId)
        if (onAbort && ev.signal) ev.signal.removeEventListener('abort', onAbort)
        if (ev.signal?.aborted) {
          stage?.classList.remove('app-page-leave')
        }
      }
    }
  })

  document.addEventListener('astro:before-swap', (event) => {
    const ev = event as Event & { newDocument: Document }
    const oldRoot = document.documentElement
    const newRoot = ev.newDocument.documentElement

    // Keep resolved theme, language, and desktop layout width strictly in sync across swaps.
    newRoot.classList.remove('app-theme-transition')
    newRoot.classList.toggle('dark', oldRoot.classList.contains('dark'))
    newRoot.classList.toggle('light', !oldRoot.classList.contains('dark'))
    newRoot.style.colorScheme = oldRoot.style.colorScheme
    newRoot.lang = $locale.get()
    if (oldRoot.dataset.layout) {
      newRoot.dataset.layout = oldRoot.dataset.layout
    }

    const oldMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    const newMeta = ev.newDocument.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    if (oldMeta && newMeta) newMeta.content = oldMeta.content

    const stage = ev.newDocument.querySelector<HTMLElement>('[data-page-stage]')
    if (stage) {
      stage.classList.remove(
        'app-page-leave',
        'app-page-enter',
        'app-page-slide-from-right',
        'app-page-slide-from-left',
      )
      stage.classList.add(nextAnimation)
    }
  })

  document.addEventListener('astro:after-swap', () => {
    syncRouteFromLocation()
    syncStaticI18n($locale.get())
    const isTraverse = isTraverseNavigation
    isTraverseNavigation = false

    if (!isTraverse) {
      if (window.location.hash) {
        try {
          const id = decodeURIComponent(window.location.hash.slice(1))
          document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
        } catch {
          // Ignore malformed fragments.
        }
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      }
    }

    initTocSpy()
    initBackToTop()
  })

  document.addEventListener('astro:page-load', () => {
    document.querySelector<HTMLElement>('[data-page-stage]')?.classList.remove('app-page-leave')
    hydratePersistedStores()
    syncRouteFromLocation()
    syncStaticI18n($locale.get())
    pageLoading.done()
  })
}

bootRouterBridge()
