// Run by .github/workflows/video.yml: node action/src/main.ts
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {createClient} from '@sanity/client'
import {sanityStore, videoDocuments} from 'video'
import {r2Config, sanityConfig, uploadIdFrom} from './env.ts'
import {processUpload} from './pipeline.ts'
import {r2Storage} from './r2.ts'
import {transcode} from './transcode.ts'

const env = process.env
const uploadId = uploadIdFrom(env)
if (!uploadId) throw new Error('UPLOAD_ID is missing or not an upload ID')

const folder = await mkdtemp(join(env.RUNNER_TEMP || tmpdir(), 'video-'))
try {
  const outcome = await processUpload(uploadId, {
    documents: videoDocuments(sanityStore(createClient(sanityConfig(env)))),
    storage: r2Storage(r2Config(env)),
    transcode,
    folder,
    run: env.GITHUB_RUN_ID,
    sleep,
    log: console.log,
  })
  console.log(`Outcome: ${outcome}`)
  if (outcome === 'failed') process.exitCode = 1
} finally {
  await rm(folder, {recursive: true, force: true})
}
