import {AwsClient} from 'aws4fetch'

export type R2Credentials = {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

/** Long enough to start a 5 GiB upload on a slow connection. */
export const UPLOAD_URL_SECONDS = 3600

/**
 * A URL that allows one PUT to `key`, with exactly this Content-Type, for an hour.
 * The URL is a credential: never log it.
 */
export async function presignPut(r2: R2Credentials, key: string, contentType: string) {
  const client = new AwsClient({
    accessKeyId: r2.accessKeyId,
    secretAccessKey: r2.secretAccessKey,
    service: 's3',
    region: 'auto',
  })
  const url = new URL(`https://${r2.accountId}.r2.cloudflarestorage.com/${r2.bucket}/${key}`)
  url.searchParams.set('X-Amz-Expires', String(UPLOAD_URL_SECONDS))
  const signed = await client.sign(
    new Request(url, {method: 'PUT', headers: {'Content-Type': contentType}}),
    // aws4fetch leaves Content-Type unsigned unless told otherwise.
    {aws: {signQuery: true, allHeaders: true}},
  )
  return signed.url
}
