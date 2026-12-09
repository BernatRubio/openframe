import type {SanityClient} from '@sanity/client'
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

/** The VideoStore for a Sanity dataset. The client needs a token that can read drafts and write. */
export function sanityStore(client: SanityClient): VideoStore {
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
        transaction.patch(id, (patch) => {
          const guarded = patch.ifRevisionId(rev).set(set)
          return unset.length > 0 ? guarded.unset(unset) : guarded
        })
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
