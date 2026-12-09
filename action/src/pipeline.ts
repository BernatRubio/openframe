import {join} from 'node:path'
import {masterKey, posterKey, renditionKey} from './keys.ts'
import {MESSAGES} from './messages.ts'
import {processingPatches, readyPatches, type Ready} from './patches.ts'
import {planRenditions, type Rendition} from './plan.ts'
import type {Probe} from './probe.ts'
import type {Storage} from './r2.ts'
import type {Documents} from './sanity.ts'

/** A failure with a message for the Designer, written to the video's `error`. */
export class DesignerError extends Error {}

export type Media = {
  probe: (path: string) => Promise<Probe | undefined>
  encode: (input: string, probe: Probe, renditions: Rendition[], outputs: string[]) => Promise<void>
  poster: (rendition: string, probe: Probe, output: string) => Promise<void>
}

export type Deps = {
  docs: Documents
  storage: Storage
  media: Media
  /** An empty folder for the Master and the outputs. */
  workdir: string
  sleep: (ms: number) => Promise<void>
  log: (message: string) => void
}

/**
 * - `ready`: the Renditions and Poster are in R2 and every video holding the upload says so.
 * - `abandoned`: no document holds the upload any more (re-uploaded, draft discarded, Project deleted),
 *   so everything it stored has been deleted.
 * - `duplicate`: an earlier run already finished this upload.
 */
export type Outcome = 'ready' | 'abandoned' | 'duplicate'

// The Studio saves the upload ID before the upload starts, so it's normally there long before the Action.
// This covers a slow save.
const FIND_ATTEMPTS = 7
const FIND_INTERVAL_MS = 15_000

/** Turns a Master into Renditions and a Poster and records them on every video holding it (ADR-0003). */
export async function processUpload(uploadId: string, deps: Deps): Promise<Outcome> {
  const {docs, storage, media, workdir, log} = deps
  const master = masterKey(uploadId)

  if (!(await waitForTargets(deps))) {
    log('No document holds this upload. Deleting its Master.')
    await storage.remove(master)
    return 'abandoned'
  }
  await docs.update(processingPatches)

  const masterPath = join(workdir, 'master')
  if (!(await storage.download(master, masterPath))) {
    const targets = await docs.find()
    if (targets.length === 0) return 'abandoned'
    if (targets.every((t) => t.videos.every((v) => v.status === 'ready'))) {
      log('The Master is gone and every video is ready: an earlier run finished this upload.')
      return 'duplicate'
    }
    throw new DesignerError(MESSAGES.masterMissing)
  }

  const probe = await media.probe(masterPath)
  if (!probe) throw new DesignerError(MESSAGES.unreadable)
  const renditions = planRenditions(probe)
  log(
    `Master: ${probe.width}×${probe.height}, ${probe.duration.toFixed(1)} s` +
      `${probe.hdr ? ', HDR' : ''}${probe.hasAudio ? '' : ', no audio'}. ` +
      `Renditions: ${renditions.map((r) => `${r.width}×${r.height}`).join(', ')}.`,
  )

  const outputs = renditions.map((r) => join(workdir, `${r.name}.mp4`))
  const posterPath = join(workdir, 'poster.jpg')
  await media.encode(masterPath, probe, renditions, outputs)
  await media.poster(outputs[0], probe, posterPath)

  // Record what was actually written, not what was planned.
  const sources: Ready['sources'] = []
  let duration = probe.duration
  for (const [i, rendition] of renditions.entries()) {
    const written = await media.probe(outputs[i])
    if (!written) throw new Error(`Rendition ${rendition.name} is unreadable`)
    if (i === 0) duration = written.duration
    sources.push({
      name: rendition.name,
      key: renditionKey(uploadId, rendition.name),
      width: written.width,
      height: written.height,
    })
  }

  const stored = [...sources.map((s) => s.key), posterKey(uploadId)]
  for (const [i, source] of sources.entries()) {
    await storage.upload(source.key, outputs[i], 'video/mp4')
  }
  await storage.upload(posterKey(uploadId), posterPath, 'image/jpeg')

  const ready: Ready = {
    sources,
    posterKey: posterKey(uploadId),
    duration,
    aspectRatio: sources[0].width / sources[0].height,
  }
  const patched = await docs.update((targets) => readyPatches(targets, ready))
  if (patched === 0) {
    log('No document holds this upload any more. Deleting what it stored.')
    for (const key of [...stored, master]) await storage.remove(key)
    return 'abandoned'
  }

  await storage.remove(master)
  log(`Ready: ${patched} video(s) updated.`)
  return 'ready'
}

async function waitForTargets({docs, sleep}: Deps) {
  for (let attempt = 1; attempt <= FIND_ATTEMPTS; attempt++) {
    if ((await docs.find()).length > 0) return true
    if (attempt < FIND_ATTEMPTS) await sleep(FIND_INTERVAL_MS)
  }
  return false
}
