// A VideoStore over documents in memory, for tests. It reads and writes the same shape Sanity stores.
import type {Video} from './lifecycle.ts'
import type {VideoStore} from './store.ts'

type Item = {_type: string; _key?: string; [field: string]: unknown}
export type StoredDocument = {_id: string; _type: string; _rev?: string; visualMedia?: Item[]}

export function memoryStore(
  documents: StoredDocument[],
  {beforeWrite}: {beforeWrite?: (store: MemoryStore) => void} = {},
) {
  const byId = new Map(documents.map((d, i) => [d._id, {_rev: `r${i}`, ...structuredClone(d)}]))
  let revisions = 0

  const store = {
    async find(uploadId) {
      return [...byId.values()].flatMap((doc) => {
        const videos = (doc.visualMedia ?? [])
          .filter((item) => item._type === 'video' && item.uploadId === uploadId && item._key)
          // A copy, as Sanity would return: nothing outside the store changes it in place.
          .map((item) => ({key: item._key!, video: structuredClone(item) as Video}))
        return videos.length > 0 ? [{id: doc._id, rev: doc._rev!, videos}] : []
      })
    },
    async write(writes) {
      beforeWrite?.(memory)
      if (writes.some((w) => byId.get(w.id)?._rev !== w.rev)) return 'conflict'
      for (const w of writes) {
        const doc = byId.get(w.id)!
        for (const {key, change} of w.videos) {
          const item = doc.visualMedia?.find((i) => i._key === key)
          if (!item) continue
          for (const field of change.unset) delete item[field]
          Object.assign(item, structuredClone(change.set))
        }
        doc._rev = `w${++revisions}`
      }
      return 'written'
    },
  } satisfies VideoStore

  const memory = {
    ...store,
    get: (id: string) => byId.get(id),
    /** What a Designer's edit does: the document moves on to a new revision. */
    touch: (id: string) => void (byId.get(id)!._rev = `e${++revisions}`),
  }
  return memory
}

export type MemoryStore = ReturnType<typeof memoryStore>
