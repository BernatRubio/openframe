// The production Transport: the Worker over fetch, and R2 over XMLHttpRequest, because fetch can't report
// upload progress.
import {UploadError, type Transport, type UploadTicket} from './videoUpload'

export function workerTransport(workerUrl: string | undefined): Transport {
  async function call(path: string, token: string, body: object = {}): Promise<unknown> {
    if (!workerUrl) throw new UploadError('Video upload isn’t set up yet. Tell the Developer.')
    let response: Response
    try {
      response = await fetch(`${workerUrl.replace(/\/+$/, '')}${path}`, {
        method: 'POST',
        headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      })
    } catch {
      throw new UploadError(
        'Couldn’t reach the upload service. Check your connection and try again.',
      )
    }
    const data = (await response.json().catch(() => ({}))) as {error?: string}
    if (!response.ok) {
      throw new UploadError(data.error ?? `The upload service failed (HTTP ${response.status}).`)
    }
    return data
  }

  return {
    requestTicket: async (token, size, contentType) =>
      (await call('/uploads', token, {size, contentType})) as UploadTicket,
    complete: async (token, uploadId) => void (await call(`/uploads/${uploadId}/complete`, token)),
    put: (file, ticket, onProgress) =>
      guardingTab(
        () =>
          new Promise<void>((resolve, reject) => {
            const request = new XMLHttpRequest()
            request.open('PUT', ticket.url)
            for (const [name, value] of Object.entries(ticket.headers)) {
              request.setRequestHeader(name, value)
            }
            let lastPercent = -1
            request.upload.onprogress = (event) => {
              if (!event.lengthComputable) return
              // One update per percent keeps the form from re-rendering constantly.
              const percent = Math.floor((event.loaded / event.total) * 100)
              if (percent === lastPercent) return
              lastPercent = percent
              onProgress(event.loaded, event.total)
            }
            request.onload = () =>
              request.status >= 200 && request.status < 300
                ? resolve()
                : reject(
                    new UploadError(
                      `Storage refused the upload (HTTP ${request.status}). Try again.`,
                    ),
                  )
            request.onerror = () =>
              reject(
                new UploadError('The upload was interrupted. Check your connection and try again.'),
              )
            request.send(file)
          }),
      ),
  }
}

// Closing or reloading the tab would kill the upload, so the browser asks first.
const warn = (event: BeforeUnloadEvent) => event.preventDefault()
let sending = 0

async function guardingTab<T>(send: () => Promise<T>) {
  if (sending++ === 0) window.addEventListener('beforeunload', warn)
  try {
    return await send()
  } finally {
    if (--sending === 0) window.removeEventListener('beforeunload', warn)
  }
}
