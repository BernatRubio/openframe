import {describe, expect, it, vi} from 'vitest'
import {dispatchVideo} from './dispatch'

describe('dispatchVideo', () => {
  it('sends only the upload ID to the workflow', async () => {
    const fetchFn = vi.fn(async () => new Response(null, {status: 204}))
    const ok = await dispatchVideo(
      'id-1',
      {repository: 'o/r', token: 't'},
      fetchFn as unknown as typeof fetch,
    )
    expect(ok).toBe(true)
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.github.com/repos/o/r/dispatches')
    expect(JSON.parse(init.body as string)).toEqual({
      event_type: 'video-uploaded',
      client_payload: {uploadId: 'id-1'},
    })
    expect(init.headers).toMatchObject({'User-Agent': expect.any(String)})
  })

  it('reports a refusal', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', {status: 401}))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(
      await dispatchVideo(
        'id-1',
        {repository: 'o/r', token: 't'},
        fetchFn as unknown as typeof fetch,
      ),
    ).toBe(false)
  })
})
