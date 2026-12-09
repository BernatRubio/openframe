// Uploads Masters to R2 through the Worker (ADR-0003). It lives outside React so an upload keeps going when
// the Designer leaves the video's form, and the input picks it up again when they come back.

import {videoWorkerUrl} from '../env'
import type {LocalUpload} from './videoState'

/** A failure with a message the Designer can act on. */
export class UploadError extends Error {}

/** What the Worker hands out: where to PUT the Master, and the headers its signature requires. */
export type UploadTicket = {uploadId: string; url: string; headers: Record<string, string>}

const uploads = new Map<string, LocalUpload>()
const listeners = new Set<() => void>()

function report(upload: LocalUpload) {
  uploads.set(upload.uploadId, upload)
  for (const listener of listeners) listener()
  guardUnload()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The state of an upload started in this window, if any. Stable between changes, for useSyncExternalStore. */
export const getUpload = (uploadId: string | undefined) =>
  uploadId ? uploads.get(uploadId) : undefined

/** Asks the Worker for an upload URL. Nothing is stored yet. */
export async function requestUpload(token: string, size: number, contentType: string) {
  return (await callWorker('/uploads', token, {size, contentType})) as UploadTicket
}

/** Sends the Master, then asks the Worker to start processing. Progress is reported through getUpload. */
export async function sendUpload(file: File, ticket: UploadTicket, token: string) {
  const {uploadId} = ticket
  try {
    report({uploadId, phase: 'sending', loaded: 0, total: file.size})
    await put(file, ticket, (loaded, total) => report({uploadId, phase: 'sending', loaded, total}))
    report({uploadId, phase: 'starting'})
    await callWorker(`/uploads/${uploadId}/complete`, token)
    report({uploadId, phase: 'started'})
  } catch (error) {
    report({
      uploadId,
      phase: 'failed',
      error: error instanceof UploadError ? error.message : 'The upload failed. Try again.',
    })
  }
}

async function callWorker(path: string, token: string, body?: object): Promise<unknown> {
  if (!videoWorkerUrl) throw new UploadError('Video upload isn’t set up yet. Tell the Developer.')
  let response: Response
  try {
    response = await fetch(`${videoWorkerUrl.replace(/\/+$/, '')}${path}`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
      body: JSON.stringify(body ?? {}),
    })
  } catch {
    throw new UploadError('Couldn’t reach the upload service. Check your connection and try again.')
  }
  const data = (await response.json().catch(() => ({}))) as {error?: string}
  if (!response.ok) {
    throw new UploadError(data.error ?? `The upload service failed (HTTP ${response.status}).`)
  }
  return data
}

// XMLHttpRequest, because fetch can't report upload progress.
function put(
  file: File,
  ticket: UploadTicket,
  onProgress: (loaded: number, total: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', ticket.url)
    for (const [name, value] of Object.entries(ticket.headers))
      request.setRequestHeader(name, value)
    let lastPercent = -1
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      // One update per percent is plenty, and keeps the form from re-rendering constantly.
      const percent = Math.floor((event.loaded / event.total) * 100)
      if (percent === lastPercent) return
      lastPercent = percent
      onProgress(event.loaded, event.total)
    }
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new UploadError(`Storage refused the upload (HTTP ${request.status}). Try again.`))
    request.onerror = () =>
      reject(new UploadError('The upload was interrupted. Check your connection and try again.'))
    request.send(file)
  })
}

// Closing or reloading the tab would kill a running upload, so the browser asks first.
const warn = (event: BeforeUnloadEvent) => event.preventDefault()
let guarding = false

function guardUnload() {
  const running = [...uploads.values()].some((u) => u.phase === 'sending' || u.phase === 'starting')
  if (running === guarding) return
  guarding = running
  if (running) window.addEventListener('beforeunload', warn)
  else window.removeEventListener('beforeunload', warn)
}
