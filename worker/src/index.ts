import {verifyUser} from './auth'
import {dispatchVideo} from './dispatch'
import {handle} from './handler'
import {presignPut} from './presign'

/** Set in wrangler.jsonc (vars, r2_buckets) and with `wrangler secret put` (the last three). */
export interface Env {
  BUCKET: R2Bucket
  SANITY_PROJECT_ID: string
  R2_ACCOUNT_ID: string
  R2_BUCKET: string
  GITHUB_REPOSITORY: string
  /** Comma-separated. */
  ALLOWED_ORIGINS: string
  R2_ACCESS_KEY_ID: string
  R2_SECRET_ACCESS_KEY: string
  GITHUB_DISPATCH_TOKEN: string
}

/** Hands the Studio upload URLs for Masters and starts the Action once they're stored (ADR-0003). */
export default {
  fetch: (request, env) =>
    handle(request, {
      allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
      verifyUser: (authorization) => verifyUser(authorization, env.SANITY_PROJECT_ID),
      presignPut: (key, contentType) =>
        presignPut(
          {
            accountId: env.R2_ACCOUNT_ID,
            bucket: env.R2_BUCKET,
            accessKeyId: env.R2_ACCESS_KEY_ID,
            secretAccessKey: env.R2_SECRET_ACCESS_KEY,
          },
          key,
          contentType,
        ),
      headObject: async (key) => {
        const object = await env.BUCKET.head(key)
        return object && {size: object.size}
      },
      dispatch: (uploadId) =>
        dispatchVideo(uploadId, {
          repository: env.GITHUB_REPOSITORY,
          token: env.GITHUB_DISPATCH_TOKEN,
        }),
      newUploadId: () => crypto.randomUUID(),
    }),
} satisfies ExportedHandler<Env>
