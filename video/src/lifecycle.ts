import {posterKey, renditionKey} from './keys.ts'
import {MESSAGES} from './messages.ts'

// The video's lifecycle (ADR-0003): which event may move a video from which status to which, and what each
// step writes. Every part of the pipeline asks `next` instead of deciding for itself.

export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed'

/** A `video` object as stored in Sanity: the fields the pipeline owns. */
export type Video = {
  status?: VideoStatus
  uploadId?: string
  sources?: {_key: string; _type: 'rendition'; key: string; width: number; height: number}[]
  posterKey?: string
  duration?: number
  aspectRatio?: number
  error?: string
}

export type VideoField = keyof Video

export type VideoEvent =
  /** The Studio chose a file and got an upload ID for it. */
  | {type: 'uploadStarted'; uploadId: string}
  /** The Studio couldn't send the file. `error` says why, for the Designer. */
  | {type: 'uploadFailed'; uploadId: string; error: string}
  /** The Studio sent the file and the Worker asked the Action to process it. */
  | {type: 'uploadSent'; uploadId: string}
  /** The Action picked the Upload up: on first run, or when the Developer retries a failed one. */
  | {type: 'processingStarted'; uploadId: string}
  /** The Action stored the Renditions and the Poster. */
  | {type: 'processingSucceeded'; uploadId: string; result: Processed}
  /** The Action couldn't make the Renditions. `run` names the workflow run, for the Developer. */
  | {type: 'processingFailed'; uploadId: string; reason: FailureReason; run?: string}
  /** The Action's run ended without reporting: it crashed, timed out or was cancelled. */
  | {type: 'processingStopped'; uploadId: string; run?: string}

/** Why processing failed, which decides what the Designer is told. */
export type FailureReason = 'unreadable' | 'masterMissing' | 'unexpected'

/** What the Action made from a Master. Renditions are largest first, named by their short side. */
export type Processed = {
  renditions: readonly {name: string; width: number; height: number}[]
  /** Seconds. */
  duration: number
  /** Width ÷ height, as displayed. */
  aspectRatio: number
}

/** What to write to the video: fields to set and fields to remove. */
export type Change = {set: Partial<Video>; unset: VideoField[]}

// What an Upload produced, cleared when the next one starts. The Designer's own `poster` is not among them.
const RESULTS: VideoField[] = ['sources', 'posterKey', 'duration', 'aspectRatio', 'error']

/** The change an event makes to a video, or undefined when it doesn't apply to it. */
export function next(video: Video, event: VideoEvent): Change | undefined {
  // A new file replaces whatever the video held before, so it applies to any video.
  if (event.type === 'uploadStarted') {
    return {set: {status: 'uploading', uploadId: event.uploadId}, unset: RESULTS}
  }
  // Every other event is about one Upload, and means nothing to a video that holds another.
  if (video.uploadId !== event.uploadId) return undefined

  switch (event.type) {
    case 'uploadFailed':
      return video.status === 'uploading'
        ? {set: {status: 'failed', error: event.error}, unset: []}
        : undefined
    case 'uploadSent':
      // Only from `uploading`: recorded late, it must not undo what the Action has already reported.
      return video.status === 'uploading' ? {set: {status: 'processing'}, unset: []} : undefined
    case 'processingStarted':
      return video.status === 'uploading' || video.status === 'failed'
        ? {set: {status: 'processing'}, unset: ['error']}
        : undefined
    case 'processingSucceeded':
      // The files exist, so this wins over a failure the Studio recorded after sending them.
      return video.status === 'ready'
        ? undefined
        : {set: ready(event.uploadId, event.result), unset: ['error']}
    case 'processingFailed':
      return waiting(video) ? failed(MESSAGES[event.reason], event.run) : undefined
    case 'processingStopped':
      // Only videos still waiting: a precise failure recorded earlier says more than "stopped".
      return waiting(video) ? failed(MESSAGES.stopped, event.run) : undefined
  }
}

const waiting = (video: Video) => video.status === 'uploading' || video.status === 'processing'

const failed = (message: string, run?: string): Change => ({
  set: {status: 'failed', error: run ? `${message} (run ${run})` : message},
  unset: [],
})

function ready(uploadId: string, {renditions, duration, aspectRatio}: Processed): Partial<Video> {
  return {
    status: 'ready',
    sources: renditions.map(({name, width, height}) => ({
      _key: name,
      _type: 'rendition',
      key: renditionKey(uploadId, name),
      width,
      height,
    })),
    posterKey: posterKey(uploadId),
    duration: round(duration, 2),
    aspectRatio: round(aspectRatio, 4),
  }
}

const round = (n: number, digits: number) => Number(n.toFixed(digits))
