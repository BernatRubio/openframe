import {describe, expect, it} from 'vitest'
import {encodeArgs, posterArgs, TONE_MAP} from './ffmpeg.ts'

const SDR =
  'format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
import {planRenditions} from './plan.ts'
import type {Probe} from './probe.ts'

const probe: Probe = {
  videoStream: 0,
  width: 3840,
  height: 2160,
  duration: 60,
  fps: 25,
  hasAudio: true,
  hdr: false,
}
const renditions = planRenditions(probe)
const outputs = ['/w/1080.mp4', '/w/720.mp4']

/** The arguments that apply to one output: everything after the previous output path up to this one. */
const forOutput = (args: string[], output: string) => {
  const end = args.indexOf(output)
  const start =
    outputs
      .map((o) => args.indexOf(o))
      .filter((i) => i < end)
      .at(-1) ?? 0
  return args.slice(start, end)
}

describe('encodeArgs', () => {
  it('decodes once and scales a copy for each Rendition', () => {
    const args = encodeArgs('/w/master', probe, renditions, outputs)
    expect(args[args.indexOf('-filter_complex') + 1]).toBe(
      '[0:0]split=2[s0][s1];' +
        `[s0]scale=1920:1080:flags=lanczos,setsar=1,${SDR}[v0];` +
        `[s1]scale=1280:720:flags=lanczos,setsar=1,${SDR}[v1]`,
    )
  })

  it('writes web-ready H.264 with AAC, metadata stripped, fast start', () => {
    const args = forOutput(encodeArgs('/w/master', probe, renditions, outputs), '/w/720.mp4')
    expect(args.join(' ')).toContain('-map [v1] -map 0:a:0 -c:v libx264')
    expect(args.join(' ')).toContain('-crf 22 -maxrate 4M -bufsize 8M')
    expect(args.join(' ')).toContain('-c:a aac -b:a 128k -ac 2')
    expect(args.join(' ')).toContain('-map_metadata -1 -map_chapters -1 -movflags +faststart')
  })

  it('leaves out audio when the Master has none', () => {
    const args = encodeArgs('/w/master', {...probe, hasAudio: false}, renditions, outputs)
    expect(args).not.toContain('0:a:0')
    expect(args.filter((a) => a === '-an')).toHaveLength(2)
  })

  it('tone-maps HDR once, before splitting, and only HDR', () => {
    const hdr = encodeArgs('/w/master', {...probe, hdr: true}, renditions, outputs)
    expect(hdr[hdr.indexOf('-filter_complex') + 1]).toMatch(`[0:0]${TONE_MAP},split=2`)
    const sdr = encodeArgs('/w/master', probe, renditions, outputs).join(' ')
    expect(sdr).not.toContain('tonemap')
  })

  it('reads the right stream when a cover image comes first', () => {
    const args = encodeArgs('/w/master', {...probe, videoStream: 1}, renditions, outputs)
    expect(args[args.indexOf('-filter_complex') + 1]).toMatch(/^\[0:1\]split=2/)
  })
})

describe('posterArgs', () => {
  it('looks for the best frame in the first five seconds', () => {
    const args = posterArgs('/w/1080.mp4', probe, '/w/poster.jpg')
    expect(args.join(' ')).toContain('-t 5.000 -i /w/1080.mp4 -vf thumbnail=n=125 -frames:v 1')
  })

  it('looks at the whole video when it is shorter', () => {
    const args = posterArgs('/w/1080.mp4', {...probe, duration: 2, fps: 30}, '/w/poster.jpg')
    expect(args.join(' ')).toContain('-t 2.000 -i /w/1080.mp4 -vf thumbnail=n=60')
  })
})
