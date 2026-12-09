import {describe, expect, it} from 'vitest'
import {checkMaster, MAX_MASTER_BYTES} from './index.ts'

const mov = (size: number) => ({name: 'film.mov', size, type: 'video/quicktime'})

describe('checkMaster', () => {
  it('accepts a video up to exactly 5 GiB, giving the type to upload it with', () => {
    expect(checkMaster(mov(5 * 1024 ** 3))).toEqual({ok: true, contentType: 'video/quicktime'})
    expect(MAX_MASTER_BYTES).toBe(5_368_709_120)
  })

  it('refuses anything larger, suggesting a lighter export', () => {
    expect(checkMaster(mov(5 * 1024 ** 3 + 1))).toEqual({
      ok: false,
      problem: expect.stringMatching(/5\.3 GB.*ProRes 422 LT/),
    })
  })

  it('refuses an empty file, or a size it can’t trust', () => {
    for (const size of [0, -1, 1.5, Number.NaN]) {
      expect(checkMaster(mov(size))).toMatchObject({ok: false})
    }
    expect(checkMaster(mov(0))).toEqual({ok: false, problem: expect.stringMatching(/empty/)})
  })

  it('works out the type from the extension when the browser doesn’t know it', () => {
    expect(checkMaster({name: 'Final.v2.MOV', size: 1, type: ''})).toEqual({
      ok: true,
      contentType: 'video/quicktime',
    })
    expect(checkMaster({name: 'cut.mkv', size: 1, type: ''})).toMatchObject({
      contentType: 'video/x-matroska',
    })
    expect(checkMaster({name: 'a.mp4', size: 1, type: 'Video/MP4'})).toMatchObject({
      contentType: 'video/mp4',
    })
  })

  it('refuses what isn’t a video, including types that could break a signed header', () => {
    for (const file of [
      {name: 'still.png', size: 1, type: 'image/png'},
      {name: 'noextension', size: 1, type: ''},
      {name: 'x.mov', size: 1, type: 'video/mp4\r\nX-Evil: 1'},
      {name: 'x.mov', size: 1, type: `video/${'x'.repeat(200)}`},
    ]) {
      expect(checkMaster(file)).toEqual({
        ok: false,
        problem: expect.stringMatching(/isn’t a video/),
      })
    }
  })
})
