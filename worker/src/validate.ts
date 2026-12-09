// Request checks. Each failure carries the HTTP status and a message the Studio can show the Designer.

/** A single presigned PUT to R2 takes at most 5 GiB (ADR-0003). Twin of MAX_MASTER_BYTES in studio/schemaTypes/rules.ts. */
export const MAX_MASTER_BYTES = 5 * 1024 ** 3

/** What `crypto.randomUUID()` makes. Twin of UPLOAD_ID in action/src/env.ts. */
export const UPLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// A MIME type like video/quicktime. Strict, because it ends up in a signed header.
const VIDEO_TYPE = /^video\/[a-z0-9][a-z0-9.+-]{0,99}$/

export const masterKey = (uploadId: string) => `masters/${uploadId}`

export type Problem = {status: number; error: string}
export type UploadRequest = {size: number; contentType: string}

export function parseUploadRequest(body: unknown): UploadRequest | Problem {
  const {size, contentType} = (body ?? {}) as {size?: unknown; contentType?: unknown}
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
    return {status: 400, error: 'The file is empty or its size is unknown.'}
  }
  if (size > MAX_MASTER_BYTES) {
    return {status: 413, error: tooLarge}
  }
  const type = typeof contentType === 'string' ? contentType.toLowerCase() : ''
  if (!VIDEO_TYPE.test(type)) {
    return {status: 400, error: 'This file isn’t a video.'}
  }
  return {size, contentType: type}
}

export const tooLarge =
  'The video is larger than 5 GiB (5.3 GB). Export it lighter, e.g. as ProRes 422 LT.'

export const isProblem = (value: object): value is Problem => 'error' in value
