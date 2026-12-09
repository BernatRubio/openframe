import {next, type VideoEvent} from './lifecycle.ts'
import type {VideoStore, Write} from './store.ts'

export type Applied = {
  /** Document versions holding the Upload. 0 means no document does any more. */
  holding: number
  /** Videos the event changed. 0 with documents holding it means the event didn't apply. */
  changed: number
}

/**
 * Applies lifecycle events to every video holding an Upload, in every document version: the draft, the
 * published Project and any duplicate. Each document is written only if it hasn't changed since it was read,
 * so the Designer's edits are never overwritten; on a conflict it reads again and retries.
 */
export function videoDocuments(
  store: VideoStore,
  {
    attempts = 5,
    sleep = defaultSleep,
  }: {attempts?: number; sleep?: (ms: number) => Promise<void>} = {},
) {
  return {
    async apply(event: VideoEvent): Promise<Applied> {
      for (let attempt = 1; ; attempt++) {
        const holders = await store.find(event.uploadId)
        const writes: Write[] = holders.flatMap(({id, rev, videos}) => {
          const changes = videos.flatMap(({key, video}) => {
            const change = next(video, event)
            return change ? [{key, change}] : []
          })
          return changes.length > 0 ? [{id, rev, videos: changes}] : []
        })
        const changed = writes.reduce((n, w) => n + w.videos.length, 0)
        if (changed === 0 || (await store.write(writes)) === 'written') {
          return {holding: holders.length, changed}
        }
        if (attempt >= attempts)
          throw new Error('Documents kept changing; gave up writing the video.')
        await sleep(200 * attempt + Math.random() * 300)
      }
    },
  }
}

export type VideoDocuments = ReturnType<typeof videoDocuments>

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
