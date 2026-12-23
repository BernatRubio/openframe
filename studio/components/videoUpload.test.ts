import {describe, expect, it, vi} from 'vitest'
import {videoDocuments, type Change} from 'video'
import {memoryStore} from 'video/memory'
import {getUpload, upload, UploadError, type Transport} from './videoUpload'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

/** The Studio's world: the Worker and R2 in memory, and the dataset in memory. */
function world() {
  const store = memoryStore([
    {_id: 'drafts.p1', _type: 'project', visualMedia: [{_type: 'video', _key: 'v1'}]},
  ])
  const recorded: Change[] = []
  const transport: Transport = {
    requestTicket: vi.fn(async (_token, _size, contentType) => ({
      uploadId: ID,
      url: 'https://r2.example/masters/x?X-Amz-Signature=sig',
      headers: {'Content-Type': contentType},
    })),
    put: vi.fn(async () => {}),
    complete: vi.fn(async () => {}),
  }
  const context = {
    token: 'session-token',
    // What the form does with a change: here, write it straight to the draft's video.
    record: (change: Change) => {
      recorded.push(change)
      const video = store.get('drafts.p1')!.visualMedia![0]
      for (const field of change.unset) delete video[field]
      Object.assign(video, change.set)
      store.touch('drafts.p1')
    },
    documents: videoDocuments(store, {sleep: async () => {}}),
    transport,
    sleep: async () => {},
  }
  const video = () => store.get('drafts.p1')!.visualMedia![0]
  return {context, transport, recorded, video, store}
}

const file = (size: number, name = 'film.mov', type = 'video/quicktime') =>
  new File([new Uint8Array(Math.min(size, 8))], name, {type})

describe('upload', () => {
  it('refuses a file that can’t be a Master before asking for anything', async () => {
    const {context, transport, recorded} = world()
    const tooLarge = Object.defineProperty(file(1), 'size', {value: 5 * 1024 ** 3 + 1})
    await expect(upload(tooLarge, context)).resolves.toEqual({
      problem: expect.stringMatching(/5\.3 GB/),
    })
    await expect(upload(file(8, 'notes.txt', 'text/plain'), context)).resolves.toEqual({
      problem: expect.stringMatching(/isn’t a video/),
    })
    expect(transport.requestTicket).not.toHaveBeenCalled()
    expect(recorded).toEqual([])
  })

  it('asks the Designer to log in again when the Studio has no session to show the Worker', async () => {
    const {context, transport} = world()
    await expect(upload(file(8), {...context, token: undefined})).resolves.toEqual({
      problem: expect.stringMatching(/Log out .* in again/),
    })
    expect(transport.requestTicket).not.toHaveBeenCalled()
  })

  it('records the Upload on the video before sending the file, then hands it to the Worker', async () => {
    const {context, transport, video} = world()
    let statusWhenSent: unknown
    vi.mocked(transport.put).mockImplementation(async () => void (statusWhenSent = video().status))

    const started = await upload(file(8), context)
    if (!('finished' in started)) throw new Error(started.problem)
    await started.finished

    expect(transport.requestTicket).toHaveBeenCalledWith('session-token', 8, 'video/quicktime')
    expect(statusWhenSent).toBe('uploading')
    // Stored, so a reload before the Action starts doesn't look like an interrupted upload.
    expect(video()).toMatchObject({status: 'processing', uploadId: ID})
    expect(transport.complete).toHaveBeenCalledWith('session-token', ID)
    expect(getUpload(ID)).toEqual({uploadId: ID, phase: 'started'})
  })

  it('reports how much of the file has been sent', async () => {
    const {context, transport} = world()
    const seen: unknown[] = []
    vi.mocked(transport.put).mockImplementation(async (_file, _ticket, onProgress) => {
      onProgress(4, 8)
      seen.push(getUpload(ID))
    })
    const started = await upload(file(8), context)
    if ('finished' in started) await started.finished
    expect(seen).toEqual([{uploadId: ID, phase: 'sending', loaded: 4, total: 8}])
  })

  it('records a failed send on the video, without needing the form any more', async () => {
    const {context, transport, recorded, video} = world()
    vi.mocked(transport.put).mockRejectedValue(new UploadError('The upload was interrupted.'))

    const started = await upload(file(8), context)
    if ('finished' in started) await started.finished

    // The form was only used to start; the failure went through the documents, by upload ID.
    expect(recorded).toHaveLength(1)
    expect(video()).toMatchObject({status: 'failed', error: 'The upload was interrupted.'})
    expect(getUpload(ID)).toEqual({
      uploadId: ID,
      phase: 'failed',
      error: 'The upload was interrupted.',
    })
  })

  it('keeps trying to record a failure while the connection is down', async () => {
    const {context, transport, video} = world()
    vi.mocked(transport.put).mockRejectedValue(new UploadError('The upload was interrupted.'))
    vi.spyOn(context.documents, 'apply')
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))

    const started = await upload(file(8), context)
    if (!('finished' in started)) throw new Error(started.problem)
    await started.finished
    expect(video()).toMatchObject({status: 'failed', error: 'The upload was interrupted.'})
  })

  it('asks the Worker again, rather than failing a file that was already sent', async () => {
    const {context, transport, video} = world()
    vi.mocked(transport.complete).mockRejectedValueOnce(new UploadError('Couldn’t reach it.'))

    const started = await upload(file(8), context)
    if (!('finished' in started)) throw new Error(started.problem)
    await started.finished
    expect(transport.put).toHaveBeenCalledTimes(1)
    expect(transport.complete).toHaveBeenCalledTimes(2)
    expect(video()).toMatchObject({status: 'processing'})
  })

  it('waits for the form to save the Upload before recording its failure', async () => {
    const {context, transport, video, store} = world()
    // The form saves a moment later than it's told to.
    const pending: Change[] = []
    const save = context.record
    context.record = (change) => void pending.push(change)
    vi.mocked(transport.complete).mockRejectedValue(new UploadError('Processing couldn’t start.'))
    context.sleep = async () => {
      if (pending.length) save(pending.shift()!)
    }

    const started = await upload(file(8), context)
    if ('finished' in started) await started.finished
    expect(video()).toMatchObject({status: 'failed', error: 'Processing couldn’t start.'})
    expect(store.get('drafts.p1')).toBeDefined()
  })

  it('passes on why the Worker refused, recording nothing', async () => {
    const {context, transport, recorded} = world()
    vi.mocked(transport.requestTicket).mockRejectedValue(
      new UploadError('Your Studio session has expired.'),
    )
    await expect(upload(file(8), context)).resolves.toEqual({
      problem: 'Your Studio session has expired.',
    })
    expect(recorded).toEqual([])
  })
})
