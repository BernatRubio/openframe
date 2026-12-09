import {describe, expect, it, vi} from 'vitest'
import {videoDocuments} from 'video'
import {memoryStore, type StoredDocument} from 'video/memory'
import {processUpload, type Deps} from './pipeline.ts'
import type {Transcoded} from './transcode.ts'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

const TRANSCODED: Transcoded = {
  renditions: [
    {name: '1080', width: 1920, height: 1080, path: '/w/1080.mp4'},
    {name: '720', width: 1280, height: 720, path: '/w/720.mp4'},
  ],
  poster: '/w/poster.jpg',
  duration: 59.96,
  aspectRatio: 1920 / 1080,
}

const project = (id: string, video: object): StoredDocument => ({
  _id: id,
  _type: 'project',
  visualMedia: [{_type: 'video', _key: 'v1', uploadId: ID, ...video}],
})

/** The Action's world: Sanity in memory, R2 as a set of keys, and a transcode that always works. */
function world({
  documents = [project('drafts.p1', {status: 'uploading'})],
  masterStored = true,
}: {documents?: StoredDocument[]; masterStored?: boolean} = {}) {
  const store = memoryStore(documents)
  const stored = new Set(masterStored ? [`masters/${ID}`] : [])
  const deps: Deps = {
    documents: videoDocuments(store, {sleep: async () => {}}),
    storage: {
      download: vi.fn(async (key: string) => stored.has(key)),
      upload: vi.fn(async (key: string) => void stored.add(key)),
      remove: vi.fn(async (key: string) => void stored.delete(key)),
    },
    transcode: vi.fn(async (): Promise<Transcoded | 'unreadable'> => TRANSCODED),
    folder: '/w',
    run: '42',
    sleep: vi.fn(async () => {}),
    log: () => {},
  }
  const video = (id = 'drafts.p1') => store.get(id)?.visualMedia?.[0]
  return {deps, store, stored, video}
}

describe('processUpload', () => {
  it('records the Renditions on every version of the Project and deletes the Master', async () => {
    const {deps, stored, video} = world({
      documents: [
        project('drafts.p1', {status: 'uploading'}),
        project('p1', {status: 'uploading'}),
      ],
    })
    await expect(processUpload(ID, deps)).resolves.toBe('ready')

    for (const id of ['drafts.p1', 'p1']) {
      expect(video(id)).toMatchObject({
        status: 'ready',
        posterKey: `videos/${ID}/poster.jpg`,
        duration: 59.96,
        sources: [{key: `videos/${ID}/1080.mp4`}, {key: `videos/${ID}/720.mp4`}],
      })
    }
    expect([...stored].sort()).toEqual([
      `videos/${ID}/1080.mp4`,
      `videos/${ID}/720.mp4`,
      `videos/${ID}/poster.jpg`,
    ])
    expect(deps.storage.upload).toHaveBeenCalledWith(
      `videos/${ID}/1080.mp4`,
      '/w/1080.mp4',
      'video/mp4',
    )
    expect(deps.storage.upload).toHaveBeenCalledWith(
      `videos/${ID}/poster.jpg`,
      '/w/poster.jpg',
      'image/jpeg',
    )
  })

  it('waits for the Studio’s save, then gives up and deletes the Master', async () => {
    const {deps, stored} = world({documents: []})
    await expect(processUpload(ID, deps)).resolves.toBe('abandoned')
    expect(deps.sleep).toHaveBeenCalledTimes(6)
    expect(deps.transcode).not.toHaveBeenCalled()
    expect(stored.size).toBe(0)
  })

  it('deletes what it stored when the video was replaced during processing', async () => {
    const {deps, store, stored, video} = world()
    vi.mocked(deps.transcode).mockImplementation(async () => {
      // Meanwhile the Designer chose another file for this video.
      video()!.uploadId = '9c5b94b1-35ad-49bb-b118-8e8fc24abf80'
      store.touch('drafts.p1')
      return TRANSCODED
    })
    await expect(processUpload(ID, deps)).resolves.toBe('abandoned')
    expect(stored.size).toBe(0)
    expect(video()?.status).toBe('processing')
  })

  it('tells the Designer when the upload never finished', async () => {
    const {deps, video} = world({masterStored: false})
    await expect(processUpload(ID, deps)).resolves.toBe('failed')
    expect(video()).toMatchObject({
      status: 'failed',
      error: expect.stringMatching(/upload didn’t finish.*\(run 42\)$/),
    })
    expect(deps.transcode).not.toHaveBeenCalled()
  })

  it('does nothing when an earlier run already finished the Upload', async () => {
    const {deps, video} = world({
      documents: [project('p1', {status: 'ready', posterKey: 'kept'})],
      masterStored: false,
    })
    await expect(processUpload(ID, deps)).resolves.toBe('duplicate')
    expect(video('p1')).toMatchObject({status: 'ready', posterKey: 'kept'})
  })

  it('tells the Designer when the file isn’t a video it can read', async () => {
    const {deps, video} = world()
    vi.mocked(deps.transcode).mockResolvedValue('unreadable')
    await expect(processUpload(ID, deps)).resolves.toBe('failed')
    expect(video()).toMatchObject({
      status: 'failed',
      error: expect.stringMatching(/couldn’t be read/),
    })
  })

  it('keeps the Master after an unexpected failure, so the run can be repeated', async () => {
    const {deps, stored, video} = world()
    vi.mocked(deps.storage.upload).mockRejectedValue(new Error('PUT failed with HTTP 500'))
    await expect(processUpload(ID, deps)).resolves.toBe('failed')
    expect(video()).toMatchObject({
      status: 'failed',
      error: expect.stringMatching(/failed.*\(run 42\)$/),
    })
    // Only the generic message: the dataset is public.
    expect(video()?.error).not.toMatch(/HTTP 500/)
    expect(stored.has(`masters/${ID}`)).toBe(true)
  })

  it('finishes a retried Upload that had failed', async () => {
    const {deps, video} = world({
      documents: [project('drafts.p1', {status: 'failed', error: 'Old'})],
    })
    await expect(processUpload(ID, deps)).resolves.toBe('ready')
    expect(video()).toMatchObject({status: 'ready'})
    expect(video()).not.toHaveProperty('error')
  })
})
