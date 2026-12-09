import type {Change, Video} from './lifecycle.ts'

/** A document version (draft, published or release) holding videos of one Upload, as last read. */
export type Holder = {id: string; rev: string; videos: {key: string; video: Video}[]}

/** Changes to one document's videos, to write only if the document is still at `rev`. */
export type Write = {id: string; rev: string; videos: {key: string; change: Change}[]}

/**
 * Where documents holding videos are read and written. The seam behind `videoDocuments`:
 * Sanity in production (sanityStore.ts), memory in tests (memoryStore.ts).
 */
export type VideoStore = {
  find: (uploadId: string) => Promise<Holder[]>
  /** All or nothing. `conflict` when any document changed since it was read. */
  write: (writes: Write[]) => Promise<'written' | 'conflict'>
}
