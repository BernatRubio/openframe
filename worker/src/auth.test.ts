import {describe, expect, it, vi} from 'vitest'
import {verifyUser} from './auth'

const answering = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), {status})) as unknown as typeof fetch

describe('verifyUser', () => {
  it('asks Sanity who the token belongs to, on the project host', async () => {
    const fetchFn = answering(200, {id: 'u1', roles: [{name: 'administrator'}]})
    await expect(verifyUser('Bearer sk-abc', 'proj1', fetchFn)).resolves.toEqual({ok: true})
    expect(fetchFn).toHaveBeenCalledWith('https://proj1.api.sanity.io/v2021-06-07/users/me', {
      headers: {Authorization: 'Bearer sk-abc'},
    })
  })

  it('accepts any role but Viewer, including the older single role field', async () => {
    const editor = answering(200, {id: 'u1', roles: [{name: 'viewer'}, {name: 'editor'}]})
    await expect(verifyUser('Bearer t', 'p', editor)).resolves.toEqual({ok: true})
    const legacy = answering(200, {id: 'u1', role: 'administrator'})
    await expect(verifyUser('Bearer t', 'p', legacy)).resolves.toEqual({ok: true})
  })

  it('refuses a Viewer, or a user with no role on the project, with 403', async () => {
    const viewer = answering(200, {id: 'u1', roles: [{name: 'viewer'}]})
    await expect(verifyUser('Bearer t', 'p', viewer)).resolves.toMatchObject({status: 403})
    const outsider = answering(200, {id: 'u1', roles: []})
    await expect(verifyUser('Bearer t', 'p', outsider)).resolves.toMatchObject({status: 403})
  })

  it('refuses a missing, malformed or unknown token with 401', async () => {
    const neverCalled = vi.fn() as unknown as typeof fetch
    await expect(verifyUser(null, 'p', neverCalled)).resolves.toMatchObject({status: 401})
    await expect(verifyUser('Basic abc', 'p', neverCalled)).resolves.toMatchObject({status: 401})
    expect(neverCalled).not.toHaveBeenCalled()

    await expect(verifyUser('Bearer t', 'p', answering(200, {}))).resolves.toMatchObject({
      status: 401,
    })
    await expect(verifyUser('Bearer t', 'p', answering(401, {}))).resolves.toMatchObject({
      status: 401,
    })
  })
  it('doesn’t blame the session when Sanity is down or busy', async () => {
    for (const status of [429, 503]) {
      await expect(verifyUser('Bearer t', 'p', answering(status, {}))).rejects.toThrow(/HTTP/)
    }
  })
})
