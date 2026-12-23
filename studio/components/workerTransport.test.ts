// The Studio's side of the upload requests against the Worker's real handler, so neither can change what it sends
// or answers without the other.
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {handle, type Deps} from '../../worker/src/handler'
import {UploadError} from './videoUpload'
import {workerTransport} from './workerTransport'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

const deps = {
  verifyUser: vi.fn<Deps['verifyUser']>(),
  presignPut: vi.fn<Deps['presignPut']>(async (key) => `https://r2.example/${key}`),
  headObject: vi.fn<Deps['headObject']>(async () => ({size: 8})),
  dispatch: vi.fn<Deps['dispatch']>(),
}
const transport = workerTransport('https://worker.example/')

beforeEach(() => {
  deps.verifyUser.mockResolvedValue({ok: true})
  deps.dispatch.mockResolvedValue(true)
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    handle(new Request(url, init), {allowedOrigins: ''}, deps),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('workerTransport', () => {
  it('gets a ticket for the file it describes, showing the Designer’s session', async () => {
    const ticket = await transport.requestTicket('session', 8, 'video/mp4')
    expect(ticket).toEqual({
      uploadId: expect.any(String),
      url: `https://r2.example/masters/${ticket.uploadId}`,
      headers: {'Content-Type': 'video/mp4'},
    })
    expect(deps.verifyUser).toHaveBeenCalledWith('Bearer session')
  })

  it('asks for processing by upload ID', async () => {
    await transport.complete('session', ID)
    expect(deps.dispatch).toHaveBeenCalledWith(ID)
  })

  it('passes on the Worker’s reason for refusing', async () => {
    deps.verifyUser.mockResolvedValue({ok: false, status: 401, error: 'Log in again.'})
    await expect(transport.requestTicket('old', 8, 'video/mp4')).rejects.toEqual(
      new UploadError('Log in again.'),
    )
    deps.verifyUser.mockResolvedValue({ok: true})
    deps.dispatch.mockResolvedValue(false)
    await expect(transport.complete('session', ID)).rejects.toThrow(/couldn’t start/)
  })

  it('says so when the Worker can’t be reached', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(transport.complete('session', ID)).rejects.toThrow(/Check your connection/)
  })
})
