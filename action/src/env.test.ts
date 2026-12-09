import {describe, expect, it} from 'vitest'
import {runLabel, uploadIdFrom} from './env.ts'

describe('uploadIdFrom', () => {
  it('accepts a UUID and nothing else', () => {
    const id = crypto.randomUUID()
    expect(uploadIdFrom({UPLOAD_ID: id})).toBe(id)
    for (const UPLOAD_ID of [undefined, '', 'x; rm -rf /', `${id}/../x`, id.toUpperCase()]) {
      expect(() => uploadIdFrom({UPLOAD_ID})).toThrow(/UUID/)
    }
  })
})

describe('runLabel', () => {
  it('names the run when there is one', () => {
    expect(runLabel({GITHUB_RUN_ID: '42'})).toBe(' (run 42)')
    expect(runLabel({})).toBe('')
  })
})
