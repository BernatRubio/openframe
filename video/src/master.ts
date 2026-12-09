import {MESSAGES} from './messages.ts'

/** A single presigned PUT to R2 takes at most 5 GiB (ADR-0003). An upload URL can't enforce it, so it's checked first. */
export const MAX_MASTER_BYTES = 5 * 1024 ** 3

// Strict, because the type ends up in a signed header.
const VIDEO_TYPE = /^video\/[a-z0-9][a-z0-9.+-]{0,99}$/

// Browsers don't always know a video's type (often for .mkv, sometimes for .mov).
const TYPE_BY_EXTENSION: Record<string, string> = {
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  avi: 'video/x-msvideo',
}

/** The extensions a file picker should offer. */
export const MASTER_EXTENSIONS = Object.keys(TYPE_BY_EXTENSION).map((extension) => `.${extension}`)

export type MasterCheck = {ok: true; contentType: string} | {ok: false; problem: string}

/**
 * Whether a file can be uploaded as a Master, and the Content-Type to upload it with. The Studio checks the
 * chosen file; the Worker checks what the Studio claims, with no name.
 */
export function checkMaster(file: {size: number; type: string; name?: string}): MasterCheck {
  if (!Number.isInteger(file.size) || file.size <= 0)
    return {ok: false, problem: MESSAGES.emptyFile}
  if (file.size > MAX_MASTER_BYTES) return {ok: false, problem: MESSAGES.tooLarge}
  const contentType = videoType(file)
  return contentType ? {ok: true, contentType} : {ok: false, problem: MESSAGES.notVideo}
}

function videoType({type, name = ''}: {type: string; name?: string}) {
  const reported = type.toLowerCase()
  if (VIDEO_TYPE.test(reported)) return reported
  // Only when the browser didn't know: a type it did report, and that isn't a video, stands.
  if (reported !== '' && reported !== 'application/octet-stream') return undefined
  const extension = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  return TYPE_BY_EXTENSION[extension]
}
