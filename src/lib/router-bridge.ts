import { toast } from 'sonner'
import { APP_CONFIG, dockItems } from '@/config'
import { copyText } from '@/lib/clipboard'
import { resolveDockIndex } from '@/lib/blog-urls'
import { pageLoading } from '@/lib/page-loading'
import {
  $locale,
  $mobileMenuOpen,
  $searchOpen,
  hydratePersistedStores,
  syncRouteFromLocation,
  syncStaticI18n,
  toggleSidebar,
  translateKey,
} from '@/stores/app'

const SHRINK_DURATION_MS = 340
const SHRINK_THRESHOLD_PX = 8

let prevHeight: number | null = null
let prevWidth: number | null = null
let prevScrollY = 0
let prevDockIndex = -1
let nextAnimation = 'app-page-enter'
let isTraverseNavigation = false
let shrinkRaf: number | null = null
let scrollCancelled = false
let tocCleanup: (() => void) | null = null
let topBtnCleanup: (() => void) | null = null

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function getDockPaths(): string[] {
  const isWide =
    typeof window !== 'undefined' &&
    window.matchMedia(`(min-width: ${APP_CONFIG.mobileNav.wideBreakpointPx}px)`).matches
  return dockItems(isWide).map((item) => item.to)
}

function stopHeightAnimation(): void {
  if (shrinkRaf !== null) {
    window.cancelAnimationFrame(shrinkRaf)
    shrinkRaf = null
  }
  const outer = document.querySelector<HTMLElement>('[data-smooth-page-outer]')
  if (outer) outer.style.minHeight = ''
}

function runSmoothPageHeight(targetUrl: string, isTraverse: boolean): void {
  const outer = document.querySelector<HTMLElement>('[data-smooth-page-outer]')
  const inner = document.querySelector<HTMLElement>('[data-smooth-page-inner]')
  if (!outer || !inner) return

  stopHeightAnimation()
  const nextHeight = inner.offsetHeight
  const nextWidth = inner.offsetWidth

  const target = new URL(targetUrl, window.location.origin)

  // Browser back/forward restoration and heading anchors always take precedence over scroll easing.
  if (isTraverse || target.hash) {
    prevHeight = nextHeight
    prevWidth = nextWidth
    if (!isTraverse && target.hash) {
      try {
        const id = decodeURIComponent(target.hash.slice(1))
        document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
      } catch {
        // Ignore malformed fragments.
      }
    }
    return
  }

  const startHeight = prevHeight
  const startWidth = prevWidth
  const startScrollY = prevScrollY
  prevHeight = nextHeight
  prevWidth = nextWidth
  prevScrollY = 0

  if (
    startHeight === null ||
    startWidth === null ||
    Math.abs(nextWidth - startWidth) > 1 ||
    prefersReducedMotion()
  ) {
    return
  }

  if (nextHeight < startHeight - SHRINK_THRESHOLD_PX) {
    scrollCancelled = false
    outer.style.minHeight = `${startHeight}px`
    if (startScrollY > 0) {
      window.scrollTo({ top: startScrollY, behavior: 'instant' })
    }
    const startTime = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / SHRINK_DURATION_MS)
      const eased = 1 - Math.pow(1 - progress, 3)
      const currentHeight = startHeight + (nextHeight - startHeight) * eased
      outer.style.minHeight = `${currentHeight}px`

      if (startScrollY > 0 && !scrollCancelled) {
        window.scrollTo({
          top: startScrollY * (1 - eased),
          behavior: 'instant',
        })
      }

      if (progress < 1) {
        shrinkRaf = window.requestAnimationFrame(tick)
      } else {
        shrinkRaf = null
        outer.style.minHeight = ''
      }
    }

    shrinkRaf = window.requestAnimationFrame(tick)
    return
  }

  if (startScrollY > 0) {
    window.scrollTo({ top: startScrollY, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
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
  const key = event.key.toLowerCase()
  if (key === 'k') {
    event.preventDefault()
    $searchOpen.set(!$searchOpen.get())
  } else if (key === 'b') {
    const tag = (event.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    event.preventDefault()
    toggleSidebar()
  }
}

function bootRouterBridge(): void {
  // Do NOT mutate persisted Nano Stores synchronously before React hydrates SSR islands.
  initTocSpy()
  initBackToTop()

  if ((window as unknown as Record<string, boolean>).__lsrlBridgeMounted) return
  ;(window as unknown as Record<string, boolean>).__lsrlBridgeMounted = true

  window.addEventListener('wheel', () => { scrollCancelled = true }, { passive: true })
  window.addEventListener('touchstart', () => { scrollCancelled = true }, { passive: true })
  window.addEventListener('keydown', handleKeydown)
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
    }
    pageLoading.start()
    $mobileMenuOpen.set(false)
    // Capture scroll position before Astro's moveToLocation resets scrollY to 0.
    prevScrollY = window.scrollY

    const inner = document.querySelector<HTMLElement>('[data-smooth-page-inner]')
    prevHeight = inner ? inner.offsetHeight : null
    prevWidth = inner ? inner.offsetWidth : null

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
  })

  document.addEventListener('astro:before-swap', (event) => {
    const ev = event as Event & { newDocument: Document }
    const oldRoot = document.documentElement
    const newRoot = ev.newDocument.documentElement

    // Keep resolved theme, language, and sidebar rail state strictly in sync across swaps.
    newRoot.classList.remove('app-theme-transition')
    newRoot.classList.toggle('dark', oldRoot.classList.contains('dark'))
    newRoot.classList.toggle('light', !oldRoot.classList.contains('dark'))
    newRoot.style.colorScheme = oldRoot.style.colorScheme
    newRoot.lang = $locale.get()
    if (oldRoot.dataset.sidebar) {
      newRoot.dataset.sidebar = oldRoot.dataset.sidebar
    }

    const oldMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    const newMeta = ev.newDocument.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    if (oldMeta && newMeta) newMeta.content = oldMeta.content

    const stage = ev.newDocument.querySelector<HTMLElement>('[data-page-stage]')
    if (stage) {
      stage.classList.remove('app-page-enter', 'app-page-slide-from-right', 'app-page-slide-from-left')
      stage.classList.add(nextAnimation)
    }
  })

  document.addEventListener('astro:after-swap', () => {
    syncRouteFromLocation()
    syncStaticI18n($locale.get())
    const isTraverse = isTraverseNavigation
    isTraverseNavigation = false
    runSmoothPageHeight(window.location.href, isTraverse)
    initTocSpy()
    initBackToTop()
  })

  document.addEventListener('astro:page-load', () => {
    hydratePersistedStores()
    syncRouteFromLocation()
    syncStaticI18n($locale.get())
    pageLoading.done()
  })
}

bootRouterBridge()
