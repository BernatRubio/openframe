// Run by .github/workflows/video.yml when the main step ended without reporting (crashed, timed out, was
// cancelled): node action/src/fail.ts. The lifecycle leaves alone videos that already say more.
import {createClient} from '@sanity/client'
import {sanityStore, videoDocuments} from 'video'
import {sanityConfig, uploadIdFrom} from './env.ts'

const env = process.env
const uploadId = uploadIdFrom(env)
if (uploadId) {
  const documents = videoDocuments(sanityStore(createClient(sanityConfig(env))))
  const {changed} = await documents.apply({
    type: 'processingStopped',
    uploadId,
    run: env.GITHUB_RUN_ID,
  })
  console.log(`Marked ${changed} video(s) as failed.`)
}
