import type {VideoField} from './lifecycle.ts'
import type {Holder, VideoStore} from './store.ts'

// Projects are the only documents with videos, in their Visual Media. Allowing videos anywhere else means
// changing this query and the patch path below, together.
const QUERY = `*[_type == "project" && $uploadId in visualMedia[_type == "video"].uploadId]{
  "id": _id,
  "rev": _rev,
  "videos": visualMedia[_type == "video" && uploadId == $uploadId]{"key": _key, "video": {status, uploadId}}
}`

const itemPath = (key: string) => `visualMedia[_key=="${key}"]`

// Sanity makes keys like "a1b2c3d4e5f6". Anything else is left alone rather than spliced into a path.
const SAFE_KEY = /^[A-Za-z0-9_-]+$/

/**
 * The part of a `SanityClient` the store uses. Written out rather than imported, so a client from any copy of
 * `@sanity/client` fits: the Studio's comes from `sanity`'s own dependency, and its classes' `#private`
 * fields make two copies' `SanityClient` types incompatible.
 */
export interface StoreClient {
  withConfig(config: {apiVersion: string; perspective: 'raw'; useCdn: boolean}): {
    fetch<R>(query: string, params: Record<string, unknown>): Promise<R>
    transaction(): {
      // Plain operations, not a builder: a builder must return the client's own `Patch` class.
      patch(
        id: string,
        operations: {ifRevisionID: string; set: Record<string, unknown>; unset?: string[]},
      ): unknown
      commit(options: {visibility: 'sync'}): Promise<unknown>
    }
  }
}

/** The VideoStore for a Sanity dataset. The client needs a token that can read drafts and write. */
export function sanityStore(client: StoreClient): VideoStore {
  // Drafts and releases too, since the Designer uploads while editing a draft (since API 2025-02-19 the
  // default is `published`), and never from the CDN, which lags behind writes.
  const raw = client.withConfig({apiVersion: '2025-02-19', perspective: 'raw', useCdn: false})

  return {
    async find(uploadId) {
      const holders = await raw.fetch<Holder[]>(QUERY, {uploadId})
      return holders
        .map((holder) => ({...holder, videos: holder.videos.filter((v) => SAFE_KEY.test(v.key))}))
        .filter((holder) => holder.videos.length > 0)
    },

    async write(writes) {
      const transaction = raw.transaction()
      for (const {id, rev, videos} of writes) {
        const set: Record<string, unknown> = {}
        const unset: string[] = []
        for (const {key, change} of videos) {
          for (const [field, value] of Object.entries(change.set))
            set[`${itemPath(key)}.${field}`] = value
          for (const field of change.unset as VideoField[]) unset.push(`${itemPath(key)}.${field}`)
        }
        transaction.patch(id, {ifRevisionID: rev, set, ...(unset.length > 0 && {unset})})
      }
      try {
        await transaction.commit({visibility: 'sync'})
        return 'written'
      } catch (error) {
        // 409: a document's revision no longer matches.
        if ((error as {statusCode?: number})?.statusCode === 409) return 'conflict'
        throw error
      }
    },
  }
}
