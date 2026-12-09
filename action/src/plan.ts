/**
 * The Renditions to make from a Master: at most 1080p and 720p (ADR-0003). Each tier fits the video in a box
 * turned to match it, so a portrait video gets 1080×1920 and a panorama is capped on its long side too.
 * A video is never enlarged, and a tier that wouldn't be smaller than the one above it is skipped.
 */
export type Rendition = {
  /** The short side, which names the file: 1080.mp4, 720.mp4, or e.g. 360.mp4 for a small Master. */
  name: string
  width: number
  height: number
  crf: number
  maxrate: string
  bufsize: string
}

const TIERS = [
  {long: 1920, short: 1080, crf: 21, maxrate: '8M', bufsize: '16M'},
  {long: 1280, short: 720, crf: 22, maxrate: '4M', bufsize: '8M'},
] as const

export function planRenditions({width, height}: {width: number; height: number}): Rendition[] {
  const landscape = width >= height
  const renditions: Rendition[] = []
  for (const {long, short, ...quality} of TIERS) {
    const [boxWidth, boxHeight] = landscape ? [long, short] : [short, long]
    const scale = Math.min(1, boxWidth / width, boxHeight / height)
    const size = {width: even(width * scale), height: even(height * scale)}
    const previous = renditions.at(-1)
    if (previous && size.width >= previous.width) continue
    renditions.push({name: String(Math.min(size.width, size.height)), ...size, ...quality})
  }
  return renditions
}

// H.264 with 4:2:0 colour needs even sizes.
// The epsilon keeps float error (1919.9999…) from losing two pixels.
const even = (n: number) => Math.max(2, 2 * Math.floor(n / 2 + 1e-6))
