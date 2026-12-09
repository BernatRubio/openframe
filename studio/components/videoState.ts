import type {VideoStatus} from '../schemaTypes/rules'

/** What the video pipeline (ADR-0003) writes to a `video` object. Keys are R2 object keys, not URLs. */
export type VideoValue = {
  status?: VideoStatus
  uploadId?: string
  sources?: {_key?: string; key?: string; width?: number; height?: number}[]
  posterKey?: string
  duration?: number
  aspectRatio?: number
  error?: string
}

/**
 * The public URL of an R2 object, or undefined when the bucket's address isn't configured or there's no key.
 * Tolerates a trailing slash on the base and a leading slash on the key.
 */
export function videoUrl(base: string | undefined, key: string | undefined) {
  if (!base || !key) return undefined
  return `${base.replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`
}
