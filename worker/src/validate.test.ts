import {describe, expect, it} from 'vitest'
import {MAX_MASTER_BYTES, UPLOAD_ID, isProblem, parseUploadRequest} from './validate'

describe('parseUploadRequest', () => {
  it('accepts a video up to exactly 5 GiB, lower-casing its type', () => {
    expect(parseUploadRequest({size: MAX_MASTER_BYTES, contentType: 'video/QuickTime'})).toEqual({
      size: MAX_MASTER_BYTES,
      contentType: 'video/quicktime',
    })
  })

  it('refuses anything larger with 413', () => {
    const result = parseUploadRequest({size: MAX_MASTER_BYTES + 1, contentType: 'video/mp4'})
    expect(result).toMatchObject({status: 413, error: expect.stringMatching(/5 GiB/)})
  })

  it('refuses empty, fractional or missing sizes', () => {
    for (const size of [0, -1, 1.5, '10', undefined]) {
      expect(parseUploadRequest({size, contentType: 'video/mp4'})).toMatchObject({status: 400})
    }
  })

  it('refuses non-video types and anything that could break a header', () => {
    for (const contentType of [
      'image/png',
      'video/',
      'video/mp4\r\nX-Evil: 1',
      'video/mp4; a=b',
      1,
    ]) {
      const result = parseUploadRequest({size: 10, contentType})
      expect(isProblem(result as object) && result).toMatchObject({status: 400})
    }
  })

  it('refuses a body that is not an object', () => {
    expect(parseUploadRequest(undefined)).toMatchObject({status: 400})
    expect(parseUploadRequest('x')).toMatchObject({status: 400})
  })
})

describe('UPLOAD_ID', () => {
  it('matches what crypto.randomUUID makes, and nothing that could be a path', () => {
    expect(UPLOAD_ID.test(crypto.randomUUID())).toBe(true)
    expect(UPLOAD_ID.test('../videos/x')).toBe(false)
    expect(UPLOAD_ID.test(`${crypto.randomUUID()}/x`)).toBe(false)
  })
})
