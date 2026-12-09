// The changes the Action makes to `video` objects, as plain data so they can be tested without Sanity.

import type {VideoStatus} from './status.ts'

/** A document holding the upload, in any version (draft, published, release), and the videos that hold it. */
export type Target = {_id: string; _rev: string; videos: {_key: string; status?: VideoStatus}[]}

/** One document's patch, applied only if the document is still at `rev`. `items` counts the videos changed. */
export type DocPatch = {
  id: string
  rev: string
  set: Record<string, unknown>
  unset: string[]
  items: number
}

export type Ready = {
  sources: {name: string; key: string; width: number; height: number}[]
  posterKey: string
  duration: number
  aspectRatio: number
}

// Sanity makes keys like "a1b2c3d4e5f6". Anything else is skipped rather than spliced into a patch path.
const SAFE_KEY = /^[A-Za-z0-9_-]+$/

export function patchVideos(
  targets: Target[],
  fields: {set: Record<string, unknown>; unset?: string[]},
  onlyIf: (status: VideoStatus | undefined) => boolean = () => true,
): DocPatch[] {
  return targets.flatMap((target) => {
    const videos = target.videos.filter((v) => SAFE_KEY.test(v._key) && onlyIf(v.status))
    if (videos.length === 0) return []
    const set: Record<string, unknown> = {}
    const unset: string[] = []
    for (const {_key} of videos) {
      const path = `visualMedia[_key=="${_key}"]`
      for (const [field, value] of Object.entries(fields.set)) set[`${path}.${field}`] = value
      for (const field of fields.unset ?? []) unset.push(`${path}.${field}`)
    }
    return [{id: target._id, rev: target._rev, set, unset, items: videos.length}]
  })
}

/** The Action has picked the upload up. Leaves alone videos it has already finished. */
export const processingPatches = (targets: Target[]) =>
  patchVideos(targets, {set: {status: 'processing'}, unset: ['error']}, (s) => s === 'uploading')

export const readyPatches = (targets: Target[], ready: Ready) =>
  patchVideos(targets, {
    set: {
      status: 'ready',
      sources: ready.sources.map(({name, key, width, height}) => ({
        _key: name,
        _type: 'rendition',
        key,
        width,
        height,
      })),
      posterKey: ready.posterKey,
      duration: round(ready.duration, 2),
      aspectRatio: round(ready.aspectRatio, 4),
    },
    unset: ['error'],
  })

export const failedPatches = (
  targets: Target[],
  message: string,
  onlyIf: (status: VideoStatus | undefined) => boolean,
) => patchVideos(targets, {set: {status: 'failed', error: message}}, onlyIf)

const round = (n: number, digits: number) => Number(n.toFixed(digits))
