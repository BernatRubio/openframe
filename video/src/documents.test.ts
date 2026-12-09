import {describe, expect, it} from 'vitest'
import {videoDocuments} from './index.ts'
import {memoryStore} from './memoryStore.ts'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'
const OTHER = '9c5b94b1-35ad-49bb-b118-8e8fc24abf80'

const project = (id: string, videos: object[]) => ({
  _id: id,
  _type: 'project',
  visualMedia: [{_type: 'image', _key: 'img'}, ...videos.map((v) => ({_type: 'video', ...v}))],
})

const statusOf = (store: ReturnType<typeof memoryStore>, id: string, key: string) =>
  store.get(id)?.visualMedia?.find((item) => item._key === key)?.status

describe('videoDocuments', () => {
  it('applies an event to every version of the Project holding the Upload', async () => {
    const store = memoryStore([
      project('drafts.p1', [{_key: 'v1', status: 'uploading', uploadId: ID}]),
      project('p1', [{_key: 'v1', status: 'uploading', uploadId: ID}]),
      project('p2', [{_key: 'v9', status: 'uploading', uploadId: OTHER}]),
    ])
    const result = await videoDocuments(store).apply({type: 'processingStarted', uploadId: ID})

    expect(result).toEqual({holding: 2, changed: 2})
    expect(statusOf(store, 'drafts.p1', 'v1')).toBe('processing')
    expect(statusOf(store, 'p1', 'v1')).toBe('processing')
    expect(statusOf(store, 'p2', 'v9')).toBe('uploading')
  })
  it('reads again and retries when the Designer edits in between', async () => {
    let edits = 0
    const store = memoryStore(
      [project('drafts.p1', [{_key: 'v1', status: 'uploading', uploadId: ID}])],
      {
        beforeWrite: (s) => {
          if (edits++ === 0) s.touch('drafts.p1')
        },
      },
    )
    const sleeps: number[] = []
    const documents = videoDocuments(store, {sleep: async (ms) => void sleeps.push(ms)})

    await expect(documents.apply({type: 'processingStarted', uploadId: ID})).resolves.toEqual({
      holding: 1,
      changed: 1,
    })
    expect(statusOf(store, 'drafts.p1', 'v1')).toBe('processing')
    expect(sleeps).toHaveLength(1)
  })

  it('gives up when the documents never stop changing', async () => {
    const store = memoryStore([project('p1', [{_key: 'v1', status: 'uploading', uploadId: ID}])], {
      beforeWrite: (s) => s.touch('p1'),
    })
    const documents = videoDocuments(store, {attempts: 3, sleep: async () => {}})
    await expect(documents.apply({type: 'processingStarted', uploadId: ID})).rejects.toThrow(
      /kept changing/,
    )
  })

  it('tells “no document holds it” apart from “nothing to change”', async () => {
    const store = memoryStore([project('p1', [{_key: 'v1', status: 'ready', uploadId: ID}])])
    const documents = videoDocuments(store)
    await expect(documents.apply({type: 'processingStarted', uploadId: OTHER})).resolves.toEqual({
      holding: 0,
      changed: 0,
    })
    const before = store.get('p1')?._rev
    await expect(documents.apply({type: 'processingStarted', uploadId: ID})).resolves.toEqual({
      holding: 1,
      changed: 0,
    })
    expect(store.get('p1')?._rev).toBe(before)
  })
})
