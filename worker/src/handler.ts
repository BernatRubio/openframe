import {checkMaster, isUploadId, masterKey, MAX_MASTER_BYTES, MESSAGES, newUploadId} from 'video'
import type {AuthResult} from './auth'

/** The Worker's settings, as written in wrangler.jsonc. */
export type Config = {
  /** Comma-separated Studio origins allowed to call the Worker. */
  allowedOrigins: string
}

/** Everything the handler needs from the outside world, so tests can fake it. */
export type Deps = {
  verifyUser: (authorization: string | null) => Promise<AuthResult>
  presignPut: (key: string, contentType: string) => Promise<string>
  /** The stored object's size, or null if it doesn't exist. */
  headObject: (key: string) => Promise<{size: number} | null>
  dispatch: (uploadId: string) => Promise<boolean>
  newUploadId?: () => string
}

const COMPLETE = /^\/uploads\/([^/]+)\/complete$/

/**
 * POST /uploads {size, contentType}        → {uploadId, url, headers}: where to PUT the Master
 * POST /uploads/:uploadId/complete         → 202 once the Action has been asked to process it
 *
 * Every request needs the Designer's Sanity token. Errors are {error}, written for the Designer.
 */
export async function handle(request: Request, config: Config, deps: Deps): Promise<Response> {
  const cors = corsHeaders(request.headers.get('Origin'), config.allowedOrigins)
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
      const body = (await request.json().catch(() => undefined)) as
        | {size?: unknown; contentType?: unknown}
        | undefined
      if (typeof body?.size !== 'number' || typeof body.contentType !== 'string') {
        return reply(400, {error: 'The upload request is incomplete.'})
      }
      // The same check the Studio ran: the Studio's word isn't proof.
      const master = checkMaster({size: body.size, type: body.contentType})
      if (!master.ok) {
        return reply(body.size > MAX_MASTER_BYTES ? 413 : 400, {error: master.problem})
      }
      const uploadId = (deps.newUploadId ?? newUploadId)()
      const url = await deps.presignPut(masterKey(uploadId), master.contentType)
      return reply(200, {uploadId, url, headers: {'Content-Type': master.contentType}})
    }

    const uploadId = complete[1]
    if (!isUploadId(uploadId)) return reply(400, {error: 'This upload ID isn’t valid.'})

    const stored = await deps.headObject(masterKey(uploadId))
    if (!stored) return reply(404, {error: 'The upload didn’t reach storage. Upload it again.'})
    if (stored.size > MAX_MASTER_BYTES) return reply(413, {error: MESSAGES.tooLarge})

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
function corsHeaders(origin: string | null, allowedOrigins: string): Record<string, string> {
  const allowed = allowedOrigins.split(',').map((o) => o.trim())
  if (!origin || !allowed.includes(origin)) return {Vary: 'Origin'}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
