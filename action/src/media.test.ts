// Runs the real ffmpeg on short generated clips. Skipped where ffmpeg isn't installed.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterAll, describe, expect, it} from 'vitest'
import {encode, makePoster} from './ffmpeg.ts'
import {planRenditions} from './plan.ts'
import {probe} from './probe.ts'
import {capture, run} from './run.ts'

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], {stdio: 'ignore'})
    return true
  } catch {
    return false
  }
})()

const dir = mkdtempSync(join(tmpdir(), 'video-test-'))
afterAll(() => rmSync(dir, {recursive: true, force: true}))

const QUIET = ['-hide_banner', '-loglevel', 'error', '-y']

/** Probes, plans, encodes and makes the Poster, as the Action does. */
async function process(master: string) {
  const source = await probe(master)
  if (!source) throw new Error('unreadable')
  const renditions = planRenditions(source)
  const outputs = renditions.map((r) => join(dir, `${r.name}.mp4`))
  await encode(master, source, renditions, outputs)
  const poster = join(dir, 'poster.jpg')
  await makePoster(outputs[0], source, poster)
  return {source, renditions, outputs, poster}
}

const colourOf = async (path: string) =>
  (
    await capture('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=pix_fmt,color_transfer,profile',
      '-of',
      'csv=p=0',
      path,
    ])
  ).trim()

describe.skipIf(!hasFfmpeg)('with ffmpeg', {timeout: 120_000}, () => {
  it('makes web-ready Renditions and a Poster from a landscape Master', async () => {
    const master = join(dir, 'landscape.mov')
    await run('ffmpeg', [
      ...QUIET,
      ...['-f', 'lavfi', '-i', 'testsrc2=size=2560x1440:rate=25:duration=2'],
      ...['-f', 'lavfi', '-i', 'sine=duration=2'],
      ...['-c:v', 'prores_ks', '-c:a', 'pcm_s16le', '-metadata', 'location=+48.85+002.35/'],
      master,
    ])
    const {outputs, poster} = await process(master)

    const written = await Promise.all(outputs.map(probe))
    expect(written.map((p) => p && `${p.width}x${p.height}`)).toEqual(['1920x1080', '1280x720'])
    expect(written.every((p) => p?.hasAudio && Math.abs(p.duration - 2) < 0.1)).toBe(true)
    expect(await colourOf(outputs[0])).toBe('High,yuv420p,bt709')

    // faststart: the index comes before the media, so playback can start early.
    const bytes = readFileSync(outputs[0])
    expect(bytes.indexOf('moov')).toBeLessThan(bytes.indexOf('mdat'))
    // GPS and other metadata from the Master doesn't reach the public file.
    const tags = await capture('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format_tags',
      outputs[0],
    ])
    expect(tags).not.toContain('location')

    expect(readFileSync(poster).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]))
  })

  it('turns a rotated HDR phone video upright and into SDR', async () => {
    const coded = join(dir, 'hlg.mov')
    const master = join(dir, 'hlg-portrait.mov')
    await run('ffmpeg', [
      ...QUIET,
      ...['-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=1'],
      '-vf',
      'setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc,format=yuv420p10le',
      ...['-c:v', 'libx264', coded],
    ])
    await run('ffmpeg', [...QUIET, '-display_rotation', '90', '-i', coded, '-c', 'copy', master])

    const {source, outputs, poster} = await process(master)
    expect(source).toMatchObject({width: 1080, height: 1920, hdr: true, hasAudio: false})
    const written = await Promise.all(outputs.map(probe))
    expect(written.map((p) => p && `${p.width}x${p.height}`)).toEqual(['1080x1920', '720x1280'])
    expect(written.every((p) => p && !p.hdr && !p.hasAudio)).toBe(true)
    expect(await colourOf(outputs[1])).toBe('High,yuv420p,bt709')
    expect(readFileSync(poster).length).toBeGreaterThan(0)
  })

  it('finds a Poster even when the clip is shorter than the frames it searches', async () => {
    const clip = join(dir, 'short.mp4')
    await run('ffmpeg', [
      ...QUIET,
      ...['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=10:duration=0.5'],
      ...['-c:v', 'libx264', clip],
    ])
    const source = await probe(clip)
    const poster = join(dir, 'short.jpg')
    // Claim 100 fps, so the search batch (50 frames) is ten times longer than the clip.
    await makePoster(clip, {...source!, fps: 100}, poster)
    expect(readFileSync(poster).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]))
  })
})
