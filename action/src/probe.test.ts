import {describe, expect, it} from 'vitest'
import anamorphic from './fixtures/anamorphic-noaudio.json' with {type: 'json'}
import audioOnly from './fixtures/audio-only.json' with {type: 'json'}
import iphone from './fixtures/iphone-hlg-portrait.json' with {type: 'json'}
import prores from './fixtures/prores-4k.json' with {type: 'json'}
import {parseProbe, type FfprobeOutput} from './probe.ts'

// The fixtures are real ffprobe output for short clips made with ffmpeg's test sources.

describe('parseProbe', () => {
  it('reads a 4K ProRes Master with audio', () => {
    expect(parseProbe(prores as FfprobeOutput)).toEqual({
      videoStream: 0,
      width: 3840,
      height: 2160,
      duration: 1,
      fps: 25,
      hasAudio: true,
      hdr: false,
    })
  })

  it('turns a rotated phone video upright and spots HLG', () => {
    expect(parseProbe(iphone as FfprobeOutput)).toMatchObject({
      width: 1080,
      height: 1920,
      fps: 30,
      hdr: true,
    })
  })

  it('applies a non-square pixel shape, and notices there is no audio', () => {
    // 720×576 with 64:45 pixels is PAL widescreen: 1024×576 as shown.
    expect(parseProbe(anamorphic as FfprobeOutput)).toMatchObject({
      width: 1024,
      height: 576,
      hasAudio: false,
    })
  })

  it('reads the older rotate tag and skips a cover image', () => {
    const output: FfprobeOutput = {
      streams: [
        {index: 0, codec_type: 'video', width: 600, height: 600, disposition: {attached_pic: 1}},
        {index: 1, codec_type: 'video', width: 1920, height: 1080, tags: {rotate: '270'}},
      ],
      format: {duration: '12.5'},
    }
    expect(parseProbe(output)).toMatchObject({videoStream: 1, width: 1080, height: 1920})
  })

  it('treats PQ as HDR too', () => {
    const output: FfprobeOutput = {
      streams: [
        {index: 0, codec_type: 'video', width: 10, height: 10, color_transfer: 'smpte2084'},
      ],
      format: {duration: '1'},
    }
    expect(parseProbe(output)?.hdr).toBe(true)
  })

  it('is undefined when there is no video to encode', () => {
    expect(parseProbe(audioOnly as FfprobeOutput)).toBeUndefined()
    expect(parseProbe({})).toBeUndefined()
    const still: FfprobeOutput = {
      streams: [{index: 0, codec_type: 'video', width: 10, height: 10}],
      format: {},
    }
    expect(parseProbe(still)).toBeUndefined()
  })
})
