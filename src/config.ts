import { ArchiveIcon, HeartIcon, HomeIcon, Link2Icon, MailIcon, UserRoundIcon } from 'lucide-react'

const env = import.meta.env ?? ({} as Record<string, string | undefined>)

export const APP_CONFIG = {
  name: env.PUBLIC_APP_NAME || env.VITE_APP_NAME || "Murasame's Blog",
  subtitle: 'Ciallo(∠・ω< )⌒★',
  url: (env.PUBLIC_SITE_URL || env.VITE_SITE_URL || 'https://blog.shirayukinoa.top').replace(/\/+$/, ''),
  favicon: '/favicon/Murasame-logo.jpg',
  defaultTheme: 'system',
  toastPosition: 'bottom-right',
  loadingBar: { routePulseMs: 260 },
  mobileNav: { maxVisibleCompact: 3, maxVisibleWide: 4, wideBreakpointPx: 390 },
  icp: '鄂ICP备2025120188号-2',
  author: 'Murasame',
  avatar: '/avatar.jpg',
  bio: '我已经下了决心，要与深爱的少女一起在这片土地生活下去。我对此无比自豪。',
  github: 'https://github.com/LeiSureLyYrsc',
  email: 'mailto:contact@shirayukinoa.top',
  qq: 'https://qm.qq.com/q/EHO5FhUHIW',
  license: 'CC BY-NC-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
} as const

export const sections = ['about', 'contact', 'friends', 'donate'] as const
export type SectionKey = (typeof sections)[number]
export const navigation = ['home', 'archive', ...sections] as const
export type NavKey = (typeof navigation)[number]

const navIcons = {
  home: HomeIcon,
  archive: ArchiveIcon,
  about: UserRoundIcon,
  contact: MailIcon,
  friends: Link2Icon,
  donate: HeartIcon,
}

export const navItems = navigation.map((labelKey) => ({
  labelKey,
  icon: navIcons[labelKey],
  to: labelKey === 'home' ? '/' : `/${labelKey}/`,
}))

export const dockItems = (wide: boolean) =>
  navItems.slice(0, wide ? APP_CONFIG.mobileNav.maxVisibleWide : APP_CONFIG.mobileNav.maxVisibleCompact)

export const pageSize = 8
