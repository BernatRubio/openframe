import type {Rendition} from './plan.ts'
import type {Probe} from './probe.ts'
import {run} from './run.ts'

const QUIET = ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y']

/** HLG or PQ to SDR BT.709. Without it, HDR phone footage looks washed out once squeezed into 8-bit. */
export const TONE_MAP =
  'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv'

/**
 * 8-bit 4:2:0, tagged BT.709 on the frames themselves: newer ffmpeg takes colour tags from the frames and
 * ignores `-color_trc` and friends on the output. The tags describe, they don't convert: a Master in another
 * SDR colour space keeps its pixels as they are.
 */
const SDR_OUTPUT =
  'format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'

/** Seconds from the start of the video in which to look for the Poster. */
export const POSTER_WINDOW = 5

/**
 * One ffmpeg run that decodes the Master once and writes every Rendition: H.264 High, 8-bit 4:2:0, AAC stereo,
 * `faststart` so playback starts before the whole file arrives. Metadata such as GPS and camera details is
 * dropped, because Renditions are public. ffmpeg applies the Master's rotation itself.
 */
export function encodeArgs(
  input: string,
  probe: Probe,
  renditions: Rendition[],
  outputs: string[],
) {
  const prepare = [...(probe.hdr ? [TONE_MAP] : []), `split=${renditions.length}`].join(',')
  const graph = [
    `[0:${probe.videoStream}]${prepare}${renditions.map((_, i) => `[s${i}]`).join('')}`,
    ...renditions.map(
      (r, i) => `[s${i}]scale=${r.width}:${r.height}:flags=lanczos,setsar=1,${SDR_OUTPUT}[v${i}]`,
    ),
  ].join(';')

  return [
    ...QUIET,
    '-i',
    input,
    '-filter_complex',
    graph,
    ...renditions.flatMap((r, i) => [
      '-map',
      `[v${i}]`,
      ...(probe.hasAudio ? ['-map', '0:a:0'] : []),
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-profile:v',
      'high',
      '-crf',
      String(r.crf),
      '-maxrate',
      r.maxrate,
      '-bufsize',
      r.bufsize,
      // A keyframe every 2 seconds, so seeking is quick.
      '-force_key_frames',
      'expr:gte(t,n_forced*2)',
      ...(probe.hasAudio ? ['-c:a', 'aac', '-b:a', '128k', '-ac', '2'] : ['-an']),
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      '-movflags',
      '+faststart',
      outputs[i],
    ]),
  ]
}

/**
 * The most representative frame of the first few seconds, as a JPEG, taken from a Rendition so it's
 * already SDR and the right way up. Skips a black first frame or a fade-in.
 */
export function posterArgs(rendition: string, probe: Probe, output: string) {
  const window = Math.min(POSTER_WINDOW, probe.duration)
  const frames = Math.max(1, Math.round(probe.fps * window))
  return [
    ...QUIET,
    '-t',
    window.toFixed(3),
    '-i',
    rendition,
    '-vf',
    `thumbnail=n=${frames}`,
    '-frames:v',
    '1',
    '-update',
    '1',
    '-q:v',
    '2',
    output,
  ]
}

export const encode = (...args: Parameters<typeof encodeArgs>) => run('ffmpeg', encodeArgs(...args))
export const makePoster = (...args: Parameters<typeof posterArgs>) =>
  run('ffmpeg', posterArgs(...args))
