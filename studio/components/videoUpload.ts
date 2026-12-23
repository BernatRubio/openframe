// Uploads a video's Master to R2 through the Worker (ADR-0003), recording each step on the video. It lives
// outside React, so an upload keeps going, and its failure is still recorded, after the form is closed.

import {checkMaster, next, type Change, type VideoDocuments, type VideoEvent} from 'video'
import type {LocalUpload} from './videoState'

/** A failure with a message the Designer can act on. */
export class UploadError extends Error {}

/** What the Worker hands out: where to PUT the Master, and the headers its signature requires. */
export type UploadTicket = {uploadId: string; url: string; headers: Record<string, string>}

/** The Worker and R2. Errors are UploadErrors, with a message the Designer can act on. */
export type Transport = {
  requestTicket: (token: string, size: number, contentType: string) => Promise<UploadTicket>
  put: (
    file: Blob,
    ticket: UploadTicket,
    onProgress: (loaded: number, total: number) => void,
  ) => Promise<void>
  complete: (token: string, uploadId: string) => Promise<void>
}

export type UploadContext = {
  /** The Designer's Sanity session, which the Worker checks. */
  token: string | undefined
  /** Writes a change to the video through its form. Used once, to start the Upload. */
  record: (change: Change) => void
  /** Every later step is recorded by upload ID, wherever the video is. */
  documents: VideoDocuments
  transport: Transport
  sleep?: (ms: number) => Promise<void>
}

// The form saves changes a moment after it's told to. A step that comes sooner waits for that save, so it lands
// on the video holding the Upload. Errors are retried too: a failed upload often means the connection is down.
const RECORD_ATTEMPTS = 10
const RECORD_INTERVAL_MS = 1000

// Asking again is much cheaper than sending the file again, and safe: the Action handles repeated requests.
const COMPLETE_ATTEMPTS = 3
const COMPLETE_INTERVAL_MS = 2000

const uploads = new Map<string, LocalUpload>()
const listeners = new Set<() => void>()

function report(upload: LocalUpload) {
  uploads.set(upload.uploadId, upload)
  for (const listener of listeners) listener()
}

/** Calls `listener` whenever an upload in this window changes. Returns the unsubscribe function. */
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** How an upload started in this window is going. Stable between changes, for useSyncExternalStore. */
export const getUpload = (uploadId: string | undefined) =>
  uploadId ? uploads.get(uploadId) : undefined

export type Started = {problem: string} | {uploadId: string; finished: Promise<void>}

/**
 * Starts uploading `file` as the video's Master. Resolves once the Upload is recorded on the video, or with
 * a problem for the Designer if it can't start; the file itself goes on uploading in the background.
 */
export async function upload(file: File, context: UploadContext): Promise<Started> {
  const master = checkMaster(file)
  if (!master.ok) return {problem: master.problem}
  const {token, transport} = context
  if (!token) return {problem: 'Log out of the Studio and in again, then upload the video.'}

  let ticket: UploadTicket
  try {
    ticket = await transport.requestTicket(token, file.size, master.contentType)
  } catch (error) {
    return {
      problem: error instanceof UploadError ? error.message : 'Something went wrong. Try again.',
    }
  }
  const {uploadId} = ticket
  context.record(next({}, {type: 'uploadStarted', uploadId})!)
  report({uploadId, phase: 'sending', loaded: 0, total: file.size})

  const finished = (async () => {
    try {
      await transport.put(file, ticket, (loaded, total) =>
        report({uploadId, phase: 'sending', loaded, total}),
      )
      report({uploadId, phase: 'starting'})
      await complete(token, uploadId, context)
      report({uploadId, phase: 'started'})
      await recordStep({type: 'uploadSent', uploadId}, context)
    } catch (error) {
      const message = error instanceof UploadError ? error.message : 'The upload failed. Try again.'
      report({uploadId, phase: 'failed', error: message})
      await recordStep({type: 'uploadFailed', uploadId, error: message}, context)
    }
  })()
  return {uploadId, finished}
}

async function complete(token: string, uploadId: string, {transport, sleep = wait}: UploadContext) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await transport.complete(token, uploadId)
    } catch (error) {
      if (attempt >= COMPLETE_ATTEMPTS) throw error
    }
    await sleep(COMPLETE_INTERVAL_MS)
  }
}

/** Never rejects: if it can't be recorded, the video keeps its last status. */
async function recordStep(event: VideoEvent, {documents, sleep = wait}: UploadContext) {
  for (let attempt = 1; attempt <= RECORD_ATTEMPTS; attempt++) {
    const applied = await documents.apply(event).catch(() => undefined)
    if (applied && applied.holding > 0) return
    await sleep(RECORD_INTERVAL_MS)
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
