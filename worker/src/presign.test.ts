import {describe, expect, it} from 'vitest'
import {presignPut} from './presign'

const r2 = {accountId: 'acct', bucket: 'openframe', accessKeyId: 'AKID', secretAccessKey: 'secret'}

describe('presignPut', () => {
  it('signs a PUT to the one key, for an hour, binding the Content-Type', async () => {
    const url = new URL(await presignPut(r2, 'masters/abc', 'video/quicktime'))
    expect(url.origin).toBe('https://acct.r2.cloudflarestorage.com')
    expect(url.pathname).toBe('/openframe/masters/abc')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('3600')
    expect(url.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toContain('content-type')
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/)
  })
})
