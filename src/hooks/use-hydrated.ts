import { useEffect, useState } from 'react'
import { hydratePersistedStores } from '@/stores/app'

export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    hydratePersistedStores()
    setHydrated(true)
  }, [])
  return hydrated
}
