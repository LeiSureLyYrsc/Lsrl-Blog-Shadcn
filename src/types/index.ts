export type Locale = 'zh-CN' | 'en-US'

export interface Post {
  slug: string
  title: string
  published: string
  updated?: string
  description: string
  image?: string
  lang?: string
  category: string
  tags: string[]
  minutes: number
  words: number
}

export interface FieldOption {
  label: string
  value: string
}

export interface FieldHint {
  name: string
  label: string
  description?: string
  input_type:
    | 'text'
    | 'password'
    | 'number'
    | 'boolean'
    | 'select'
    | 'textarea'
    | 'tags'
    | 'time'
    | 'cron'
    | 'json'
  required?: boolean
  default?: unknown
  placeholder?: string
  options?: FieldOption[]
  min_value?: number
  max_value?: number
  group?: string
}

export interface SettingsSectionSpec {
  id: string
  title: string
  description?: string
  fields: FieldHint[]
}

export interface DetailSection {
  id: string
  title: string
  kind: 'kv_grid' | 'progress_bars' | 'badge_list' | 'table' | 'alert'
  data: unknown
}

export interface TaskProgressItem {
  id: string
  title: string
  status: 'running' | 'completed' | 'failed'
  total: number
  done: number
  succeeded: number
  failed: number
  error?: string | null
}
