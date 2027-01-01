import { useSyncExternalStore } from 'react'
import { APP_CONFIG, dockItems } from '@/config'

const query = `(min-width: ${APP_CONFIG.mobileNav.wideBreakpointPx}px)`
const wide = dockItems(true)
const compact = dockItems(false)
function subscribe(notify: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

export function useDockItems() {
  const isWide = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
  return isWide ? wide : compact
}
