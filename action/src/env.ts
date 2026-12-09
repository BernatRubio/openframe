// Configuration from the workflow's environment. Never print these values: the repo's Action logs are public.

/** What `crypto.randomUUID()` makes. Twin of UPLOAD_ID in worker/src/validate.ts. */
export const UPLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

type Env = Record<string, string | undefined>

function required(env: Env, name: string) {
  const value = env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

/** The upload to process. It arrives from a dispatch payload, so it is checked before any use. */
export function uploadIdFrom(env: Env) {
  const uploadId = env.UPLOAD_ID ?? ''
  if (!UPLOAD_ID.test(uploadId)) throw new Error('UPLOAD_ID is missing or not a UUID')
  return uploadId
}

export const sanityConfig = (env: Env) => ({
  projectId: required(env, 'SANITY_PROJECT_ID'),
  dataset: env.SANITY_DATASET || 'production',
  token: required(env, 'SANITY_API_TOKEN'),
})

export const r2Config = (env: Env) => ({
  accountId: required(env, 'R2_ACCOUNT_ID'),
  bucket: required(env, 'R2_BUCKET'),
  accessKeyId: required(env, 'R2_ACCESS_KEY_ID'),
  secretAccessKey: required(env, 'R2_SECRET_ACCESS_KEY'),
})

/** " (run 123)", so the Developer can find the log from the message the Designer sees. */
export const runLabel = (env: Env) => (env.GITHUB_RUN_ID ? ` (run ${env.GITHUB_RUN_ID})` : '')
