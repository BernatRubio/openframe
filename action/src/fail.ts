// Run by .github/workflows/video.yml when the main step fails without reporting, or is cancelled or timed out:
// node action/src/fail.ts. It marks only videos still waiting, so it never hides a more precise error or a
// finished video.
import {runLabel, sanityConfig, UPLOAD_ID} from './env.ts'
import {MESSAGES} from './messages.ts'
import {failedPatches} from './patches.ts'
import {sanityClient, sanityDocuments} from './sanity.ts'

const env = process.env
const uploadId = env.UPLOAD_ID ?? ''

if (UPLOAD_ID.test(uploadId)) {
  const docs = sanityDocuments(sanityClient(sanityConfig(env)), uploadId)
  const marked = await docs.update((targets) =>
    failedPatches(
      targets,
      MESSAGES.stopped + runLabel(env),
      (status) => status === 'uploading' || status === 'processing',
    ),
  )
  console.log(`Marked ${marked} video(s) as failed.`)
}
