import {createClient, type SanityClient} from '@sanity/client'
import type {DocPatch, Target} from './patches.ts'

export type Documents = {
  /** Every document version holding the upload, and the videos in it that hold it. */
  find: () => Promise<Target[]>
  /**
   * Reads the targets afresh, builds patches from them and commits them in one transaction, each document
   * only if it hasn't changed since. Retries when the Designer edited in between. Returns the videos changed.
   */
  update: (build: (targets: Target[]) => DocPatch[]) => Promise<number>
}

export function sanityClient(config: {projectId: string; dataset: string; token: string}) {
  return createClient({
    ...config,
    apiVersion: '2025-02-19',
    useCdn: false,
    // Drafts and release versions too: the Designer uploads while editing a draft. Since 2025-02-19 the
    // default perspective is `published`, which would skip them.
    perspective: 'raw',
  })
}

// Projects are the only documents with videos. The upload ID, not the document ID, finds them, so a
// duplicated Project or a re-upload in the same video is handled without special cases.
export const TARGETS_QUERY = `*[_type == "project" && $uploadId in visualMedia[_type == "video"].uploadId]{
  _id, _rev, "videos": visualMedia[_type == "video" && uploadId == $uploadId]{_key, status}
}`

export function sanityDocuments(
  client: SanityClient,
  uploadId: string,
  {attempts = 5, sleep = defaultSleep} = {},
): Documents {
  const find = () => client.fetch<Target[]>(TARGETS_QUERY, {uploadId})

  return {
    find,
    async update(build) {
      for (let attempt = 1; ; attempt++) {
        const patches = build(await find())
        if (patches.length === 0) return 0
        const transaction = client.transaction()
        for (const {id, rev, set, unset} of patches) {
          transaction.patch(id, (patch) => {
            const checked = patch.ifRevisionId(rev).set(set)
            return unset.length > 0 ? checked.unset(unset) : checked
          })
        }
        try {
          await transaction.commit({visibility: 'sync'})
          return patches.reduce((sum, p) => sum + p.items, 0)
        } catch (error) {
          if (!isConflict(error) || attempt >= attempts) throw error
          await sleep(500 * attempt + Math.random() * 500)
        }
      }
    },
  }
}

// A document changed since it was read (its revision no longer matches).
const isConflict = (error: unknown) => (error as {statusCode?: number})?.statusCode === 409

const defaultSleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
