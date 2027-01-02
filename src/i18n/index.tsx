import { useCallback, type ReactNode } from 'react'
import { useStore } from '@nanostores/react'
import { useHydrated } from '@/hooks/use-hydrated'
import type { TranslationKey } from '@/i18n/zh-CN'
import { $locale, setLocale, translateKey } from '@/stores/app'
import type { Locale } from '@/types'

export type { TranslationKey } from '@/i18n/zh-CN'

export const SUPPORTED_LOCALES: ReadonlyArray<{
  value: Locale
  label: string
}> = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en-US', label: 'English' },
]

export type TranslateFn = (
  key: TranslationKey,
  vars?: Record<string, string | number>,
) => string

export const translate = translateKey

export function I18nProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}

export function useI18n(): {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: TranslateFn
} {
  const hydrated = useHydrated()
  const locale = useStore($locale)
  const activeLocale: Locale = hydrated ? locale : 'zh-CN'
  const t = useCallback<TranslateFn>(
    (key, vars) => translateKey(activeLocale, key, vars),
    [activeLocale],
  )
  return { locale: activeLocale, setLocale, t }
}
