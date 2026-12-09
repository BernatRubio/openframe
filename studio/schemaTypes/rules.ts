// Content rules that Sanity's built-in validators can't express.
// Each returns a message for the Designer, or undefined when the value is fine.

export type CaptionValue = {
  title?: string
  description?: string
  credits?: unknown[]
  year?: number
  location?: string
  links?: unknown[]
}

type AssetValue = {asset?: {_ref?: string}}

const filled = (text: string | undefined) => Boolean(text?.trim())

export function hasCaptionContent(caption: CaptionValue | undefined): boolean {
  if (!caption) return false
  return (
    filled(caption.title) ||
    filled(caption.description) ||
    filled(caption.location) ||
    caption.year !== undefined ||
    (caption.credits?.length ?? 0) > 0 ||
    (caption.links?.length ?? 0) > 0
  )
}

// A period's start and end are ISO dates, of which only the month and year count (ADR-0006).
export type PeriodValue = {start?: string; end?: string}

const yearMonth = (date: string) => date.slice(0, 7)

export function periodProblem(period: PeriodValue | undefined) {
  if (!period?.start || !period.end) return undefined
  return yearMonth(period.end) < yearMonth(period.start)
    ? "The end can't be before the start."
    : undefined
}

const formatYearMonth = (date: string) =>
  new Date(`${yearMonth(date)}-01T00:00:00Z`).toLocaleDateString('en', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

/** "Mar 2023–present", for a preview subtitle. Undefined until the period has a start. */
export function formatPeriod(period: PeriodValue | undefined) {
  if (!period?.start) return undefined
  return `${formatYearMonth(period.start)}–${period.end ? formatYearMonth(period.end) : 'present'}`
}

// A Slideshow or Book is optional. Leaving it empty means the Project has none.
// It's only a problem when there's a Caption but nothing to show.

export type SlideshowValue = {images?: AssetValue[]; caption?: CaptionValue}
export type BookValue = {pdf?: AssetValue; caption?: CaptionValue}

export function slideshowProblem(slideshow: SlideshowValue | undefined) {
  const hasImages = (slideshow?.images?.length ?? 0) > 0
  return !hasImages && hasCaptionContent(slideshow?.caption)
    ? 'Add at least one image, or clear the caption to leave this Project without a slideshow.'
    : undefined
}

export function bookProblem(book: BookValue | undefined) {
  return !book?.pdf?.asset && hasCaptionContent(book?.caption)
    ? 'Upload the PDF, or clear the caption to leave this Project without a book.'
    : undefined
}

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed'

export function videoProblem(video: {status?: VideoStatus} | undefined) {
  return video?.status === 'ready'
    ? undefined
    : "This video isn't ready yet, so it won't appear on the site."
}

/** A single presigned PUT to R2 takes at most 5 GiB (ADR-0003). Twin of MAX_MASTER_BYTES in worker/src/validate.ts. */
export const MAX_MASTER_BYTES = 5 * 1024 ** 3

// Browsers don't always know a video's type (often for .mkv, sometimes for .mov), so the extension decides.
const VIDEO_EXTENSIONS: Record<string, string> = {
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  avi: 'video/x-msvideo',
}

type FileLike = {name: string; size: number; type: string}

/** The Content-Type to upload a Master with, or undefined if it doesn't look like a video. */
export function masterContentType(file: FileLike) {
  const type = file.type.toLowerCase()
  if (/^video\/[a-z0-9][a-z0-9.+-]*$/.test(type)) return type
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return VIDEO_EXTENSIONS[extension]
}

/** Checked before uploading, because an upload URL can't limit the size (ADR-0003). */
export function masterProblem(file: FileLike) {
  if (file.size === 0) return 'This file is empty.'
  if (file.size > MAX_MASTER_BYTES) {
    return 'This video is larger than 5.3 GB, the most that can be uploaded. Export it lighter, e.g. as ProRes 422 LT.'
  }
  if (!masterContentType(file)) return 'This file isn’t a video. Choose an exported .mov or .mp4.'
  return undefined
}

export function projectTypeProblem(value: string | undefined, allowed: readonly string[]) {
  return value !== undefined && !allowed.includes(value)
    ? `"${value}" is no longer a Project type. Pick one from the list.`
    : undefined
}
