import { useEffect, useSyncExternalStore } from 'react'
import { useStore } from '@nanostores/react'
import { APP_CONFIG } from '@/config'
import { useI18n } from '@/i18n'
import { pageLoading } from '@/lib/page-loading'
import { cn } from '@/lib/utils'
import { $route } from '@/stores/app'

export function TopLoadingBar() {
  const route = useStore($route)
  const { t } = useI18n()
  const snapshot = useSyncExternalStore(
    pageLoading.subscribe,
    pageLoading.getSnapshot,
    pageLoading.getSnapshot,
  )

  useEffect(() => {
    pageLoading.pulse(APP_CONFIG.loadingBar.routePulseMs)
  }, [route.pathname, route.search])

  return (
    <div
      role="progressbar"
      aria-label={t('dock.progress')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(snapshot.progress)}
      aria-hidden={!snapshot.visible}
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden transition-opacity duration-250',
        snapshot.visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div
        className="app-loading-bar h-full bg-loading-bar transition-[width] duration-200 ease-out motion-reduce:transition-none"
        style={{ width: `${snapshot.progress}%` }}
      />
    </div>
  )
}
