import {describe, expect, it, vi} from 'vitest'
import {MESSAGES} from './messages.ts'
import type {DocPatch, Target} from './patches.ts'
import {DesignerError, processUpload, type Deps} from './pipeline.ts'
import type {Probe} from './probe.ts'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'
const MASTER: Probe = {
  videoStream: 0,
  width: 3840,
  height: 2160,
  duration: 60,
  fps: 25,
  hasAudio: true,
  hdr: false,
}

/**
 * A fake world: `documents` is what Sanity holds, as the Action's query would return it, applying every
 * committed patch's status so later reads see it. Pass a list of states to make it change between reads.
 */
function world({
  documents = [
    [{_id: 'drafts.p', _rev: 'r', videos: [{_key: 'k', status: 'uploading'}]}],
  ] as Target[][],
  masterStored = true,
  unreadable = false,
} = {}) {
  let reads = 0
  let current = documents[0]
  const committed: DocPatch[][] = []
  const objects = new Set(masterStored ? [`masters/${ID}`] : [])
  const read = () => {
    current = structuredClone(documents[Math.min(reads++, documents.length - 1)] ?? current)
    return current
  }

  const deps: Deps = {
    docs: {
      find: async () => read(),
      update: async (build) => {
        const patches = build(read())
        if (patches.length > 0) committed.push(patches)
        return patches.reduce((n, p) => n + p.items, 0)
      },
    },
    storage: {
      download: vi.fn(async (key: string) => objects.has(key)),
      upload: vi.fn(async (key: string) => void objects.add(key)),
      remove: vi.fn(async (key: string) => void objects.delete(key)),
    },
    media: {
      probe: vi.fn(async (path: string) => {
        if (path.endsWith('master')) return unreadable ? undefined : MASTER
        const [width, height] = path.endsWith('1080.mp4') ? [1920, 1080] : [1280, 720]
        return {...MASTER, width, height, duration: 59.96}
      }),
      encode: vi.fn(async () => {}),
      poster: vi.fn(async () => {}),
    },
    workdir: '/w',
    sleep: vi.fn(async () => {}),
    log: () => {},
  }
  return {deps, committed, objects}
}

const statuses = (committed: DocPatch[][]) =>
  committed.map((patches) =>
    patches.flatMap((p) =>
      Object.entries(p.set)
        .filter(([path]) => path.endsWith('.status'))
        .map(([, value]) => `${p.id}:${value}`),
    ),
  )

describe('processUpload', () => {
  it('encodes, stores and records the Renditions, then deletes the Master', async () => {
    const {deps, committed, objects} = world()
    await expect(processUpload(ID, deps)).resolves.toBe('ready')

    expect(statuses(committed)).toEqual([['drafts.p:processing'], ['drafts.p:ready']])
    expect([...objects].sort()).toEqual([
      `videos/${ID}/1080.mp4`,
      `videos/${ID}/720.mp4`,
      `videos/${ID}/poster.jpg`,
    ])
    expect(deps.media.encode).toHaveBeenCalledWith('/w/master', MASTER, expect.any(Array), [
      '/w/1080.mp4',
      '/w/720.mp4',
    ])
    expect(deps.media.poster).toHaveBeenCalledWith('/w/1080.mp4', MASTER, '/w/poster.jpg')

    const ready = committed[1][0].set
    expect(ready['visualMedia[_key=="k"].duration']).toBe(59.96)
    expect(ready['visualMedia[_key=="k"].aspectRatio']).toBe(1.7778)
    expect(ready['visualMedia[_key=="k"].posterKey']).toBe(`videos/${ID}/poster.jpg`)
  })

  it('also updates the published Project if it was published while processing', async () => {
    const uploading: Target = {
      _id: 'drafts.p',
      _rev: 'r',
      videos: [{_key: 'k', status: 'uploading'}],
    }
    const published: Target = {_id: 'p', _rev: 'r', videos: [{_key: 'k', status: 'processing'}]}
    const {deps, committed} = world({documents: [[uploading], [uploading], [published]]})
    await expect(processUpload(ID, deps)).resolves.toBe('ready')
    expect(statuses(committed).at(-1)).toEqual(['p:ready'])
  })

  it('waits for the Studio’s save, then gives up and deletes the Master', async () => {
    const {deps, committed, objects} = world({documents: [[]]})
    await expect(processUpload(ID, deps)).resolves.toBe('abandoned')
    expect(deps.sleep).toHaveBeenCalledTimes(6)
    expect(objects.size).toBe(0)
    expect(committed).toEqual([])
    expect(deps.media.encode).not.toHaveBeenCalled()
  })

  it('cleans up after itself when the video was replaced during processing', async () => {
    const holding: Target = {_id: 'drafts.p', _rev: 'r', videos: [{_key: 'k', status: 'uploading'}]}
    // After the encode, the query no longer finds this upload: the Designer chose another file.
    const {deps, committed, objects} = world({documents: [[holding], [holding], []]})
    await expect(processUpload(ID, deps)).resolves.toBe('abandoned')
    expect(statuses(committed)).toEqual([['drafts.p:processing']])
    expect(objects.size).toBe(0)
  })

  it('does nothing when an earlier run already finished', async () => {
    const done: Target = {_id: 'p', _rev: 'r', videos: [{_key: 'k', status: 'ready'}]}
    const {deps, committed} = world({documents: [[done]], masterStored: false})
    await expect(processUpload(ID, deps)).resolves.toBe('duplicate')
    expect(committed).toEqual([])
  })

  it('fails with a message for the Designer when the Master never arrived', async () => {
    const {deps} = world({masterStored: false})
    await expect(processUpload(ID, deps)).rejects.toEqual(new DesignerError(MESSAGES.masterMissing))
  })

  it('fails with a message for the Designer when the file isn’t a video', async () => {
    const {deps} = world({unreadable: true})
    await expect(processUpload(ID, deps)).rejects.toEqual(new DesignerError(MESSAGES.unreadable))
    expect(deps.media.encode).not.toHaveBeenCalled()
  })

  it('keeps the Master when encoding fails, so the run can be repeated', async () => {
    const {deps, objects} = world()
    vi.mocked(deps.media.encode).mockRejectedValue(new Error('ffmpeg exited with code 1'))
    await expect(processUpload(ID, deps)).rejects.toThrow('ffmpeg')
    expect(objects.has(`masters/${ID}`)).toBe(true)
  })
})
