import {capture} from './run.ts'

/** What the Action needs to know about a video file. Sizes are as displayed: rotation and pixel shape applied. */
export type Probe = {
  /** The index of the video stream to encode, in the file's stream list. */
  videoStream: number
  width: number
  height: number
  /** Seconds. */
  duration: number
  /** Frames per second, for sizing the Poster search. */
  fps: number
  hasAudio: boolean
  /** HLG or PQ, which needs tone-mapping to look right as SDR. */
  hdr: boolean
}

type Stream = {
  index: number
  codec_type?: string
  width?: number
  height?: number
  sample_aspect_ratio?: string
  avg_frame_rate?: string
  r_frame_rate?: string
  color_transfer?: string
  duration?: string
  disposition?: {attached_pic?: number}
  tags?: {rotate?: string}
  side_data_list?: {side_data_type?: string; rotation?: number}[]
}

export type FfprobeOutput = {streams?: Stream[]; format?: {duration?: string}}

const HDR_TRANSFERS = new Set(['arib-std-b67', 'smpte2084'])

export async function probe(path: string): Promise<Probe | undefined> {
  const json = await capture('ffprobe', [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_streams',
    '-show_format',
    path,
  ])
  return parseProbe(JSON.parse(json) as FfprobeOutput)
}

/** Undefined when the file has no video to encode, e.g. audio only or an image. */
export function parseProbe(output: FfprobeOutput): Probe | undefined {
  const streams = output.streams ?? []
  // A cover image in an MP4 shows up as a video stream too.
  const video = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  if (!video?.width || !video.height) return undefined

  const duration = Number(output.format?.duration ?? video.duration)
  if (!(duration > 0)) return undefined

  let width = Math.round(video.width * pixelAspect(video.sample_aspect_ratio))
  let height = video.height
  if (Math.abs(rotation(video)) % 180 === 90) [width, height] = [height, width]

  return {
    videoStream: video.index,
    width,
    height,
    duration,
    fps: frameRate(video.avg_frame_rate) || frameRate(video.r_frame_rate) || 25,
    hasAudio: streams.some((s) => s.codec_type === 'audio'),
    hdr: HDR_TRANSFERS.has(video.color_transfer ?? ''),
  }
}

/** "a:b" or "a/b" as a number, or 0 when missing or unknown ("0:1", "0/0", "N/A"). */
function fraction(value: string | undefined) {
  const [a, b] = (value ?? '').split(/[:/]/).map(Number)
  return a > 0 && b > 0 ? a / b : 0
}

/** Pixel width ÷ height, e.g. 64:45 for anamorphic PAL. Square when unknown. */
const pixelAspect = (sar: string | undefined) => fraction(sar) || 1

/** Frames per second, e.g. 30000/1001. 0 when unknown. */
const frameRate = (rate: string | undefined) => fraction(rate)

function rotation(stream: Stream) {
  const matrix = stream.side_data_list?.find((d) => d.side_data_type === 'Display Matrix')
  return matrix?.rotation ?? Number(stream.tags?.rotate ?? 0)
}
