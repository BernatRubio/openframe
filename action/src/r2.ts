import {createWriteStream} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import type {ReadableStream} from 'node:stream/web'
import {AwsClient} from 'aws4fetch'

export type Storage = {
  /** Streams the object to `path`. False if there is no such object. */
  download: (key: string, path: string) => Promise<boolean>
  upload: (key: string, path: string, contentType: string) => Promise<void>
  remove: (key: string) => Promise<void>
}

// Keys contain the upload ID, so a URL's content never changes and browsers may keep it forever.
const CACHE_CONTROL = 'public, max-age=31536000, immutable'

/** R2 through its S3 API. Requests are signed in headers, so no URL in a log is a credential. */
export function r2Storage(config: {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}): Storage {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: 's3',
    region: 'auto',
  })
  const url = (key: string) =>
    `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}/${key}`

  return {
    async download(key, path) {
      const response = await client.fetch(url(key))
      if (response.status === 404) return false
      if (!response.ok || !response.body)
        throw new Error(`GET ${key} failed with HTTP ${response.status}`)
      await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(path))
      return true
    },
    async upload(key, path, contentType) {
      const response = await client.fetch(url(key), {
        method: 'PUT',
        body: await readFile(path),
        headers: {'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL},
      })
      if (!response.ok) throw new Error(`PUT ${key} failed with HTTP ${response.status}`)
    },
    async remove(key) {
      const response = await client.fetch(url(key), {method: 'DELETE'})
      if (!response.ok && response.status !== 404) {
        throw new Error(`DELETE ${key} failed with HTTP ${response.status}`)
      }
    },
  }
}
