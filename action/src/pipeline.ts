import {join} from 'node:path'
import {masterKey, posterKey, renditionKey, type FailureReason, type VideoDocuments} from 'video'
import type {Storage} from './r2.ts'
import type {Transcoded} from './transcode.ts'

export type Deps = {
  documents: VideoDocuments
  storage: Storage
  transcode: (master: string, folder: string) => Promise<Transcoded | 'unreadable'>
  /** An empty folder for the Master and what's made from it. */
  folder: string
  /** The workflow run, named in failure messages so the Developer can find its log. */
  run?: string
  sleep: (ms: number) => Promise<void>
  log: (message: string) => void
}

/**
 * - `ready`: the Renditions and Poster are stored and every video holding the Upload says so.
 * - `abandoned`: no document holds the Upload any more, so everything it stored was deleted.
 * - `duplicate`: an earlier run already finished the Upload.
 * - `failed`: the videos say why. The Master is kept, so the run can be repeated.
 */
export type Outcome = 'ready' | 'abandoned' | 'duplicate' | 'failed'

// The Studio saves the upload ID before sending the file, so it's normally there long before the Action.
// This covers a slow save.
const FIND_ATTEMPTS = 7
const FIND_INTERVAL_MS = 15_000

/** Turns an Upload's Master into Renditions and a Poster, and records them on its videos (ADR-0003). */
export async function processUpload(uploadId: string, deps: Deps): Promise<Outcome> {
  const {documents, storage, folder, log} = deps

  if (!(await start(uploadId, deps))) {
    log('No document holds this Upload. Deleting its Master.')
    await storage.remove(masterKey(uploadId))
    return 'abandoned'
  }

  try {
    return await process(uploadId, deps)
  } catch (error) {
    // The message only: nothing here carries a credential, but keep stack traces out of the public log.
    log(`Processing failed: ${error instanceof Error ? error.message : String(error)}`)
    await fail(uploadId, 'unexpected', deps)
    return 'failed'
  }
}

async function process(uploadId: string, deps: Deps): Promise<Outcome> {
  const {documents, storage, folder, log} = deps
  const master = join(folder, 'master')
  if (!(await storage.download(masterKey(uploadId), master))) {
    // Gone because an earlier run finished and deleted it, or never fully uploaded.
    const {changed} = await fail(uploadId, 'masterMissing', deps)
    return changed === 0 ? 'duplicate' : 'failed'
  }
  const result = await deps.transcode(master, folder)
  if (result === 'unreadable') {
    await fail(uploadId, 'unreadable', deps)
    return 'failed'
  }

  const keys = [
    ...result.renditions.map((r) => renditionKey(uploadId, r.name)),
    posterKey(uploadId),
  ]
  for (const [i, {path}] of result.renditions.entries()) {
    await storage.upload(keys[i], path, 'video/mp4')
  }
  await storage.upload(posterKey(uploadId), result.poster, 'image/jpeg')

  const {holding} = await documents.apply({type: 'processingSucceeded', uploadId, result})
  if (holding === 0) {
    log('No document holds this Upload any more. Deleting what it stored.')
    for (const key of [...keys, masterKey(uploadId)]) await storage.remove(key)
    return 'abandoned'
  }
  await storage.remove(masterKey(uploadId))
  return 'ready'
}

/** Marks the Upload as processing, waiting for the Studio's save if needed. False if nothing ever holds it. */
async function start(uploadId: string, {documents, sleep}: Deps) {
  for (let attempt = 1; attempt <= FIND_ATTEMPTS; attempt++) {
    const {holding} = await documents.apply({type: 'processingStarted', uploadId})
    if (holding > 0) return true
    if (attempt < FIND_ATTEMPTS) await sleep(FIND_INTERVAL_MS)
  }
  return false
}

const fail = (uploadId: string, reason: FailureReason, {documents, run}: Deps) =>
  documents.apply({type: 'processingFailed', uploadId, reason, run})
