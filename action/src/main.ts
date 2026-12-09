// Run by .github/workflows/video.yml: node action/src/main.ts
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {r2Config, runLabel, sanityConfig, uploadIdFrom} from './env.ts'
import {encode, makePoster} from './ffmpeg.ts'
import {MESSAGES} from './messages.ts'
import {failedPatches} from './patches.ts'
import {DesignerError, processUpload} from './pipeline.ts'
import {probe} from './probe.ts'
import {r2Storage} from './r2.ts'
import {sanityClient, sanityDocuments} from './sanity.ts'

const env = process.env
const uploadId = uploadIdFrom(env)
const docs = sanityDocuments(sanityClient(sanityConfig(env)), uploadId)
const workdir = await mkdtemp(join(env.RUNNER_TEMP || tmpdir(), 'video-'))

try {
  const outcome = await processUpload(uploadId, {
    docs,
    storage: r2Storage(r2Config(env)),
    media: {probe, encode, poster: makePoster},
    workdir,
    sleep,
    log: console.log,
  })
  console.log(`Outcome: ${outcome}`)
} catch (error) {
  // The message only: no error here carries a credential, but keep stack traces out of the public log.
  console.error(`Processing failed: ${error instanceof Error ? error.message : String(error)}`)
  const message = (error instanceof DesignerError ? error.message : MESSAGES.failed) + runLabel(env)
  // The Master is kept, so the Developer can run the workflow again for this upload.
  await docs
    .update((targets) => failedPatches(targets, message, (status) => status !== 'ready'))
    .catch(() => console.error('Could not mark the video as failed.'))
  process.exitCode = 1
} finally {
  await rm(workdir, {recursive: true, force: true})
}
