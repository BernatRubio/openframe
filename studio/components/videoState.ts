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

/** An upload running in this browser window, as the upload manager (videoUpload.ts) reports it. */
export type LocalUpload = {uploadId: string} & (
  | {phase: 'sending'; loaded: number; total: number}
  | {phase: 'starting'}
  | {phase: 'started'}
  | {phase: 'failed'; error: string}
)

/** What the video input shows: the stored status, refined by an upload running in this window. */
export type Display =
  | {kind: 'empty'}
  | {kind: 'sending'; progress: number}
  | {kind: 'starting'}
  | {kind: 'processing'}
  | {kind: 'interrupted'}
  | {kind: 'ready'}
  | {kind: 'failed'; error?: string}

export function displayState(
  stored: VideoValue | undefined,
  local: LocalUpload | undefined,
): Display {
  if (!stored?.status) return {kind: 'empty'}
  switch (stored.status) {
    case 'uploading': {
      // Only this window knows how its upload is going. Anywhere else, or after a reload, it looks stuck.
      if (!local || local.uploadId !== stored.uploadId) return {kind: 'interrupted'}
      if (local.phase === 'sending') {
        return {kind: 'sending', progress: local.total > 0 ? local.loaded / local.total : 0}
      }
      if (local.phase === 'starting') return {kind: 'starting'}
      // Uploaded, and the Action was asked to start: it sets `processing` itself once it does.
      if (local.phase === 'started') return {kind: 'processing'}
      return {kind: 'failed', error: local.error}
    }
    case 'failed':
      return {kind: 'failed', error: stored.error}
    default:
      return {kind: stored.status}
  }
}

/** Fields of an earlier upload, cleared when a new file is chosen. The Designer's own `poster` stays. */
export const PIPELINE_RESULT_FIELDS = ['sources', 'posterKey', 'duration', 'aspectRatio', 'error']
