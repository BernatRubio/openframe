// Runs the real ffmpeg on tiny clips made with its test sources. Skipped where ffmpeg isn't installed; CI has it.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterAll, describe, expect, it} from 'vitest'
import {transcode} from './transcode.ts'

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], {stdio: 'ignore'})
    return true
  } catch {
    return false
  }
})()

const root = mkdtempSync(join(tmpdir(), 'transcode-test-'))
afterAll(() => rmSync(root, {recursive: true, force: true}))
let clips = 0

/** A short clip from ffmpeg's test sources, plus its own folder for the outputs. */
function clip({
  size,
  seconds = 0.4,
  rate = 10,
  audio = true,
  args = [] as string[],
  name = 'master.mov',
}: {
  size: string
  seconds?: number
  rate?: number
  audio?: boolean
  args?: string[]
  name?: string
}) {
  const folder = join(root, String(++clips))
  execFileSync('mkdir', ['-p', folder])
  const master = join(folder, name)
  execFileSync('ffmpeg', [
    ...['-hide_banner', '-loglevel', 'error', '-y'],
    ...['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=${rate}:duration=${seconds}`],
    ...(audio ? ['-f', 'lavfi', '-i', `sine=duration=${seconds}`, '-shortest'] : []),
    ...args,
    master,
  ])
  return {master, folder}
}

/** The first frame's average luma, 0–255. */
const brightness = (path: string) =>
  Number(
    execFileSync('ffmpeg', [
      ...['-hide_banner', '-loglevel', 'error', '-i', path],
      ...['-vf', 'format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'],
      ...['-frames:v', '1', '-f', 'null', '-'],
    ])
      .toString()
      .match(/YAVG=([\d.]+)/)![1],
  )

const probe = (path: string, entries: string) =>
  execFileSync('ffprobe', ['-v', 'error', '-of', 'csv=p=0', '-show_entries', entries, path])
    .toString()
    .trim()

describe.skipIf(!hasFfmpeg)('transcode', {timeout: 120_000}, () => {
  it('makes 1080p and 720p H.264 Renditions and a Poster from a larger Master', async () => {
    const {master, folder} = clip({
      size: '2560x1440',
      args: ['-c:v', 'prores_ks', '-c:a', 'pcm_s16le', '-metadata', 'location=+48.85+002.35/'],
    })
    const result = await transcode(master, folder)
    if (result === 'unreadable') throw new Error('unexpectedly unreadable')

    expect(result.renditions.map((r) => [r.name, r.width, r.height])).toEqual([
      ['1080', 1920, 1080],
      ['720', 1280, 720],
    ])
    expect(result.duration).toBeCloseTo(0.4, 1)
    expect(result.aspectRatio).toBeCloseTo(16 / 9, 3)

    const [large] = result.renditions
    expect(probe(large.path, 'stream=codec_name,profile,pix_fmt,color_transfer')).toBe(
      'h264,High,yuv420p,bt709\naac,LC',
    )
    // faststart: the index comes before the media, so playback starts before the download ends.
    const bytes = readFileSync(large.path)
    expect(bytes.indexOf('moov')).toBeLessThan(bytes.indexOf('mdat'))
    // Renditions are public: the Master's location doesn't reach them.
    expect(probe(large.path, 'format_tags')).not.toContain('48.85')
    // A JPEG.
    expect(readFileSync(result.poster).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]))
  })

  it('turns a rotated HDR phone video upright and into SDR', async () => {
    const coded = clip({
      size: '1920x1080',
      audio: false,
      name: 'coded.mov',
      args: [
        '-vf',
        'setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc,format=yuv420p10le',
        ...['-c:v', 'libx264'],
      ],
    })
    const master = join(coded.folder, 'master.mov')
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-display_rotation',
      '90',
      '-i',
      coded.master,
      '-c',
      'copy',
      master,
    ])

    const result = await transcode(master, coded.folder)
    if (result === 'unreadable') throw new Error('unexpectedly unreadable')
    expect(result.renditions.map((r) => [r.width, r.height])).toEqual([
      [1080, 1920],
      [720, 1280],
    ])
    expect(probe(result.renditions[1].path, 'stream=pix_fmt,color_transfer')).toBe('yuv420p,bt709')
    // Converted, not just relabelled: relabelling keeps the HLG levels, which look washed out as SDR.
    expect(Math.abs(brightness(result.renditions[1].path) - brightness(master))).toBeGreaterThan(5)
  })

  it('caps a panorama by its long side', async () => {
    const {master, folder} = clip({size: '4000x1000', audio: false, seconds: 0.2})
    const result = await transcode(master, folder)
    expect(
      result !== 'unreadable' && result.renditions.map((r) => [r.name, r.width, r.height]),
    ).toEqual([
      ['480', 1920, 480],
      ['320', 1280, 320],
    ])
  })

  it('never enlarges a small Master, making a single Rendition', async () => {
    const {master, folder} = clip({size: '640x360'})
    const result = await transcode(master, folder)
    expect(
      result !== 'unreadable' && result.renditions.map((r) => [r.name, r.width, r.height]),
    ).toEqual([['360', 640, 360]])
  })

  it('shows non-square pixels at their real shape', async () => {
    // PAL widescreen: 720×576 stored, 1024×576 shown.
    const {master, folder} = clip({
      size: '720x576',
      args: ['-vf', 'setsar=64/45', '-c:v', 'libx264'],
    })
    const result = await transcode(master, folder)
    expect(result !== 'unreadable' && result.renditions.map((r) => [r.width, r.height])).toEqual([
      [1024, 576],
    ])
  })

  it('leaves audio out when the Master has none', async () => {
    const {master, folder} = clip({size: '640x360', audio: false})
    const result = await transcode(master, folder)
    if (result === 'unreadable') throw new Error('unexpectedly unreadable')
    expect(probe(result.renditions[0].path, 'stream=codec_type')).toBe('video')
  })

  it('finds a Poster in a clip shorter than its search window', async () => {
    const {master, folder} = clip({size: '320x240', seconds: 0.3, audio: false})
    const result = await transcode(master, folder)
    expect(result !== 'unreadable' && readFileSync(result.poster).subarray(0, 2)).toEqual(
      Buffer.from([0xff, 0xd8]),
    )
  })

  it('calls a file with no video in it unreadable', async () => {
    const folder = join(root, 'unreadable')
    execFileSync('mkdir', ['-p', folder])
    const text = join(folder, 'notes.mov')
    writeFileSync(text, 'not a video')
    await expect(transcode(text, folder)).resolves.toBe('unreadable')

    const sound = join(folder, 'sound.m4a')
    execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=duration=0.3', sound])
    await expect(transcode(sound, folder)).resolves.toBe('unreadable')
  })
})
