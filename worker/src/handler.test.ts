import {isUploadId} from 'video'
import {describe, expect, it, vi} from 'vitest'
import {handle, type Config, type Deps} from './handler'

const STUDIO = 'https://openframe.sanity.studio'
const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

// As written in wrangler.jsonc.
const config: Config = {allowedOrigins: ` ${STUDIO} , http://localhost:3333`}

function fakeDeps(overrides: Partial<Deps> = {}): Deps {
  return {
    verifyUser: vi.fn(async () => ({ok: true}) as const),
    presignPut: vi.fn(async (key: string) => `https://r2.example/${key}?X-Amz-Signature=sig`),
    headObject: vi.fn(async () => ({size: 1000})),
    dispatch: vi.fn(async () => true),
    ...overrides,
  }
}

const post = (path: string, body?: unknown, origin = STUDIO) =>
  new Request(`https://worker.example${path}`, {
    method: 'POST',
    headers: {Origin: origin, Authorization: 'Bearer t', 'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  })

describe('POST /uploads', () => {
  it('hands out a presigned URL for masters/<new id>, with the header to send', async () => {
    const deps = fakeDeps()
    const response = await handle(
      post('/uploads', {size: 10, contentType: 'video/mp4'}),
      config,
      deps,
    )
    expect(response.status).toBe(200)
    const ticket = (await response.json()) as {uploadId: string}
    expect(isUploadId(ticket.uploadId)).toBe(true)
    expect(ticket).toEqual({
      uploadId: ticket.uploadId,
      url: `https://r2.example/masters/${ticket.uploadId}?X-Amz-Signature=sig`,
      headers: {'Content-Type': 'video/mp4'},
    })
    expect(deps.presignPut).toHaveBeenCalledWith(`masters/${ticket.uploadId}`, 'video/mp4')
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(STUDIO)
  })

  it('checks the user before anything else', async () => {
    const deps = fakeDeps({
      verifyUser: async () => ({ok: false, status: 401, error: 'Log in again'}),
    })
    const response = await handle(
      post('/uploads', {size: 10, contentType: 'video/mp4'}),
      config,
      deps,
    )
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({error: 'Log in again'})
    expect(deps.presignPut).not.toHaveBeenCalled()
  })

  it('refuses a file the Studio would refuse too, with the same reason', async () => {
    const response = await handle(
      post('/uploads', {size: 10, contentType: 'image/png'}),
      config,
      fakeDeps(),
    )
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({error: expect.stringMatching(/isn’t a video/)})
  })

  it('refuses a bad request with the reason', async () => {
    const tooBig = await handle(
      post('/uploads', {size: 6 * 1024 ** 3, contentType: 'video/mp4'}),
      config,
      fakeDeps(),
    )
    expect(tooBig.status).toBe(413)
    const notJson = await handle(
      new Request('https://worker.example/uploads', {method: 'POST', body: '{'}),
      config,
      fakeDeps(),
    )
    expect(notJson.status).toBe(400)
  })
})

describe('POST /uploads/:uploadId/complete', () => {
  it('starts processing once the Master is stored', async () => {
    const deps = fakeDeps()
    const response = await handle(post(`/uploads/${ID}/complete`), config, deps)
    expect(response.status).toBe(202)
    expect(deps.headObject).toHaveBeenCalledWith(`masters/${ID}`)
    expect(deps.dispatch).toHaveBeenCalledWith(ID)
  })

  it('refuses an ID that isn’t a UUID, without touching storage', async () => {
    const deps = fakeDeps()
    const response = await handle(post('/uploads/..%2Fvideos/complete'), config, deps)
    expect(response.status).toBe(400)
    expect(deps.headObject).not.toHaveBeenCalled()
  })

  it('says so when the Master never arrived, or is too large', async () => {
    const missing = await handle(
      post(`/uploads/${ID}/complete`),
      config,
      fakeDeps({headObject: async () => null}),
    )
    expect(missing.status).toBe(404)
    const huge = await handle(
      post(`/uploads/${ID}/complete`),
      config,
      fakeDeps({headObject: async () => ({size: 6 * 1024 ** 3})}),
    )
    expect(huge.status).toBe(413)
  })

  it('reports when GitHub refuses the dispatch', async () => {
    const response = await handle(
      post(`/uploads/${ID}/complete`),
      config,
      fakeDeps({dispatch: async () => false}),
    )
    expect(response.status).toBe(502)
    expect(((await response.json()) as {error: string}).error).toMatch(/couldn’t start/)
  })
})

describe('routing and CORS', () => {
  it('answers the preflight for the Studio only', async () => {
    const preflight = (origin: string) =>
      new Request('https://worker.example/uploads', {method: 'OPTIONS', headers: {Origin: origin}})
    const studio = await handle(preflight(STUDIO), config, fakeDeps())
    expect(studio.status).toBe(204)
    expect(studio.headers.get('Access-Control-Allow-Headers')).toMatch(/Authorization/)
    const other = await handle(preflight('https://evil.example'), config, fakeDeps())
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const local = await handle(preflight('http://localhost:3333'), config, fakeDeps())
    expect(local.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3333')
  })

  it('knows only its two routes, and only POST', async () => {
    expect((await handle(post('/'), config, fakeDeps())).status).toBe(404)
    const get = new Request('https://worker.example/uploads')
    expect((await handle(get, config, fakeDeps())).status).toBe(405)
  })

  it('hides unexpected errors behind a generic message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await handle(
      post('/uploads', {size: 10, contentType: 'video/mp4'}),
      config,
      fakeDeps({presignPut: async () => Promise.reject(new Error('boom'))}),
    )
    expect(response.status).toBe(500)
    expect(((await response.json()) as {error: string}).error).not.toMatch(/boom/)
  })
})
