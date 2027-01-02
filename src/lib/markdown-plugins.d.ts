export interface PublicImageMeta {
  width: number
  height: number
  ratio: string
}

export function resolvePublicImageMeta(url: string, fileLabel?: string): PublicImageMeta | null
export function remarkArticle(): unknown
export function createRehypeArticle(siteUrl: string): unknown
