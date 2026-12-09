// Configuration from the workflow's environment. Never print these values: the repo's Action logs are public.
import {isUploadId} from 'video'

type Env = Record<string, string | undefined>

function required(env: Env, name: string) {
  const value = env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

/** The Upload to process, or undefined. It comes from a dispatch payload, so it's checked before any use. */
export const uploadIdFrom = (env: Env) => (isUploadId(env.UPLOAD_ID) ? env.UPLOAD_ID : undefined)

export const sanityConfig = (env: Env) => ({
  projectId: required(env, 'SANITY_PROJECT_ID'),
  dataset: env.SANITY_DATASET || 'production',
  token: required(env, 'SANITY_API_TOKEN'),
  // The video store sets its own API version and perspective. These two only keep the client from warning
  // in the public log, and from ever reading the CDN, which lags behind writes.
  apiVersion: '2025-02-19',
  useCdn: false,
})

export const r2Config = (env: Env) => ({
  accountId: required(env, 'R2_ACCOUNT_ID'),
  bucket: required(env, 'R2_BUCKET'),
  accessKeyId: required(env, 'R2_ACCESS_KEY_ID'),
  secretAccessKey: required(env, 'R2_SECRET_ACCESS_KEY'),
})
