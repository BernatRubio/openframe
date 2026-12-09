import {join} from 'node:path'
import type {Processed} from 'video'
import {encode, makePoster} from './ffmpeg.ts'
import {planRenditions} from './plan.ts'
import {probe} from './probe.ts'

/** What `transcode` wrote: the Processed result the video records, plus where each file is. */
export type Transcoded = Omit<Processed, 'renditions'> & {
  renditions: {name: string; width: number; height: number; path: string}[]
  poster: string
}

/**
 * Turns a Master into web-ready Renditions and a Poster, written to `folder`:
 * - H.264 High, 8-bit, AAC stereo, `faststart`, 1080p and 720p at most, never enlarged, upright,
 *   HDR tone-mapped to SDR, with the Master's metadata (GPS, camera) left out because Renditions are public;
 * - a JPEG Poster: the most representative frame of the first five seconds.
 *
 * Sizes and duration are measured on the files written, not taken from the plan.
 * `unreadable` when the Master has no video ffmpeg can read.
 */
export async function transcode(
  master: string,
  folder: string,
): Promise<Transcoded | 'unreadable'> {
  const source = await probe(master).catch(() => undefined)
  if (!source) return 'unreadable'

  const plan = planRenditions(source)
  const paths = plan.map((r) => join(folder, `${r.name}.mp4`))
  const poster = join(folder, 'poster.jpg')
  await encode(master, source, plan, paths)
  await makePoster(paths[0], source, poster)

  const renditions = []
  for (const [i, {name}] of plan.entries()) {
    const written = await probe(paths[i])
    if (!written) throw new Error(`Rendition ${name} is unreadable`)
    renditions.push({name, width: written.width, height: written.height, path: paths[i]})
  }
  const duration = (await probe(paths[0]))!.duration
  return {renditions, poster, duration, aspectRatio: renditions[0].width / renditions[0].height}
}
