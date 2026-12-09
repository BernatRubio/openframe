import {describe, expect, it} from 'vitest'
import {planRenditions} from './plan.ts'

const sizes = (width: number, height: number) =>
  planRenditions({width, height}).map((r) => `${r.name}:${r.width}x${r.height}`)

describe('planRenditions', () => {
  it('makes 1080p and 720p from a larger landscape Master', () => {
    expect(sizes(3840, 2160)).toEqual(['1080:1920x1080', '720:1280x720'])
    expect(sizes(1920, 1080)).toEqual(['1080:1920x1080', '720:1280x720'])
  })

  it('turns the boxes for a portrait video', () => {
    expect(sizes(1080, 1920)).toEqual(['1080:1080x1920', '720:720x1280'])
  })

  it('caps a panorama by its long side', () => {
    expect(sizes(8000, 2000)).toEqual(['480:1920x480', '320:1280x320'])
  })

  it('never enlarges, and skips a tier that wouldn’t be smaller', () => {
    expect(sizes(1280, 720)).toEqual(['720:1280x720'])
    expect(sizes(640, 360)).toEqual(['360:640x360'])
    expect(sizes(1440, 1080)).toEqual(['1080:1440x1080', '720:960x720'])
  })

  it('names files after their real short side', () => {
    expect(sizes(1600, 900)).toEqual(['900:1600x900', '720:1280x720'])
  })

  it('rounds odd sizes down to even ones', () => {
    expect(sizes(1919, 1081)).toEqual(['1080:1916x1080', '720:1278x720'])
    expect(sizes(853, 479)).toEqual(['478:852x478'])
  })

  it('gives the larger Rendition the higher quality budget', () => {
    const [large, small] = planRenditions({width: 1920, height: 1080})
    expect(large).toMatchObject({crf: 21, maxrate: '8M'})
    expect(small).toMatchObject({crf: 22, maxrate: '4M'})
  })
})
