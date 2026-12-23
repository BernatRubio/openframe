import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterAll, afterEach, describe, expect, it, vi} from 'vitest'
import {r2Storage} from './r2.ts'

const folder = mkdtempSync(join(tmpdir(), 'r2-test-'))
afterAll(() => rmSync(folder, {recursive: true, force: true}))
afterEach(() => vi.unstubAllGlobals())

const storage = r2Storage({accountId: 'a', bucket: 'b', accessKeyId: 'k', secretAccessKey: 's'})
const answering = (status: number, body: string | null = null) =>
  vi.stubGlobal('fetch', async () => new Response(body, {status}))

describe('r2Storage', () => {
  it('writes a stored object to the path', async () => {
    answering(200, 'film')
    const path = join(folder, 'master')
    await expect(storage.download('masters/x', path)).resolves.toBe(true)
    expect(readFileSync(path, 'utf8')).toBe('film')
  })

  // The pipeline tells the Designer to upload again only when the Master is really missing.
  it('tells a missing object apart from a refused request', async () => {
    answering(404)
    await expect(storage.download('masters/x', join(folder, 'none'))).resolves.toBe(false)
    answering(403)
    await expect(storage.download('masters/x', join(folder, 'none'))).rejects.toThrow(/HTTP 403/)
  })

  it('treats removing a missing object as done, but not a refusal', async () => {
    answering(404)
    await expect(storage.remove('masters/x')).resolves.toBeUndefined()
    answering(403)
    await expect(storage.remove('masters/x')).rejects.toThrow(/HTTP 403/)
  })
})
