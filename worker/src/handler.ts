import type {AuthResult} from './auth'
import {
  MAX_MASTER_BYTES,
  UPLOAD_ID,
  isProblem,
  masterKey,
  parseUploadRequest,
  tooLarge,
} from './validate'

/** Everything the handler needs from the outside world, so tests can fake it. */
export type Deps = {
  allowedOrigins: readonly string[]
  verifyUser: (authorization: string | null) => Promise<AuthResult>
  presignPut: (key: string, contentType: string) => Promise<string>
  /** The stored object's size, or null if it doesn't exist. */
  headObject: (key: string) => Promise<{size: number} | null>
  dispatch: (uploadId: string) => Promise<boolean>
  newUploadId: () => string
}

const COMPLETE = /^\/uploads\/([^/]+)\/complete$/

/**
 * POST /uploads {size, contentType}        → {uploadId, url, headers}: where to PUT the Master
 * POST /uploads/:uploadId/complete         → 202 once the Action has been asked to process it
 *
 * Every request needs the Designer's Sanity token. Errors are {error}, written for the Designer.
 */
export async function handle(request: Request, deps: Deps): Promise<Response> {
  const cors = corsHeaders(request.headers.get('Origin'), deps.allowedOrigins)
  const reply = (status: number, body?: object) =>
    new Response(body ? JSON.stringify(body) : null, {
      status,
      headers: {...cors, ...(body && {'Content-Type': 'application/json'})},
    })

  if (request.method === 'OPTIONS') return reply(204)

  const {pathname} = new URL(request.url)
  const complete = pathname.match(COMPLETE)
  if (pathname !== '/uploads' && !complete) return reply(404, {error: 'Not found.'})
  if (request.method !== 'POST') return reply(405, {error: 'Method not allowed.'})

  try {
    const auth = await deps.verifyUser(request.headers.get('Authorization'))
    if (!auth.ok) return reply(auth.status, {error: auth.error})

    if (!complete) {
      const body = await request.json().catch(() => undefined)
      const upload = parseUploadRequest(body)
      if (isProblem(upload)) return reply(upload.status, {error: upload.error})

      const uploadId = deps.newUploadId()
      const url = await deps.presignPut(masterKey(uploadId), upload.contentType)
      return reply(200, {uploadId, url, headers: {'Content-Type': upload.contentType}})
    }

    const uploadId = complete[1]
    if (!UPLOAD_ID.test(uploadId)) return reply(400, {error: 'This upload ID isn’t valid.'})

    const master = await deps.headObject(masterKey(uploadId))
    if (!master) return reply(404, {error: 'The upload didn’t reach storage. Upload it again.'})
    if (master.size > MAX_MASTER_BYTES) return reply(413, {error: tooLarge})

    if (!(await deps.dispatch(uploadId))) {
      return reply(502, {
        error: 'The video was uploaded, but processing couldn’t start. Tell the Developer.',
      })
    }
    return reply(202, {uploadId})
  } catch (error) {
    // Only the message: requests carry tokens, and presigned URLs are credentials.
    console.error(`Unexpected error: ${error instanceof Error ? error.message : 'unknown'}`)
    return reply(500, {error: 'Something went wrong. Try again in a minute.'})
  }
}

/** CORS for the Studio's origins only. Other origins get no CORS headers, so browsers block them. */
export function corsHeaders(origin: string | null, allowed: readonly string[]): HeadersInit {
  if (!origin || !allowed.includes(origin)) return {Vary: 'Origin'}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
