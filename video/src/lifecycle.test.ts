import {describe, expect, it} from 'vitest'
import {next} from './index.ts'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

describe('uploadStarted', () => {
  it('marks a video with no file yet as uploading under the new upload ID', () => {
    expect(next({}, {type: 'uploadStarted', uploadId: ID})).toEqual({
      set: {status: 'uploading', uploadId: ID},
      unset: ['sources', 'posterKey', 'duration', 'aspectRatio', 'error'],
    })
  })
})

describe('uploadFailed', () => {
  it('records why the upload failed', () => {
    const video = {status: 'uploading', uploadId: ID} as const
    expect(next(video, {type: 'uploadFailed', uploadId: ID, error: 'Connection lost.'})).toEqual({
      set: {status: 'failed', error: 'Connection lost.'},
      unset: [],
    })
  })

  it('ignores an upload the video no longer holds', () => {
    const replaced = {status: 'uploading', uploadId: 'another-upload'} as const
    expect(next(replaced, {type: 'uploadFailed', uploadId: ID, error: 'x'})).toBeUndefined()
  })

  it('never undoes processing that has already started', () => {
    for (const status of ['processing', 'ready'] as const) {
      expect(next({status, uploadId: ID}, {type: 'uploadFailed', uploadId: ID, error: 'x'})).toBe(
        undefined,
      )
    }
  })
})

describe('uploadSent', () => {
  const sent = {type: 'uploadSent', uploadId: ID} as const

  it('shows a sent video as processing before the Action picks it up', () => {
    expect(next({status: 'uploading', uploadId: ID}, sent)).toEqual({
      set: {status: 'processing'},
      unset: [],
    })
  })

  it('changes nothing once the Action has reported', () => {
    for (const status of ['processing', 'ready', 'failed'] as const) {
      expect(next({status, uploadId: ID}, sent)).toBeUndefined()
    }
  })
})

describe('processingStarted', () => {
  const started = {type: 'processingStarted', uploadId: ID} as const

  it('moves an uploaded video on to processing', () => {
    expect(next({status: 'uploading', uploadId: ID}, started)).toEqual({
      set: {status: 'processing'},
      unset: ['error'],
    })
  })

  it('shows a manual retry of a failed video as processing again, without the old error', () => {
    expect(next({status: 'failed', uploadId: ID, error: 'Old reason'}, started)).toEqual({
      set: {status: 'processing'},
      unset: ['error'],
    })
  })

  it('changes nothing for a second run of the same Upload', () => {
    expect(next({status: 'processing', uploadId: ID}, started)).toBeUndefined()
    expect(next({status: 'ready', uploadId: ID}, started)).toBeUndefined()
  })
})

describe('processingSucceeded', () => {
  const succeeded = {
    type: 'processingSucceeded',
    uploadId: ID,
    result: {
      renditions: [
        {name: '1080', width: 1920, height: 1080},
        {name: '720', width: 1280, height: 720},
      ],
      duration: 61.23456,
      aspectRatio: 1920 / 1080,
    },
  } as const

  it('records the Renditions and Poster under the Upload’s keys', () => {
    expect(next({status: 'processing', uploadId: ID}, succeeded)).toEqual({
      set: {
        status: 'ready',
        sources: [
          {
            _key: '1080',
            _type: 'rendition',
            key: `videos/${ID}/1080.mp4`,
            width: 1920,
            height: 1080,
          },
          {_key: '720', _type: 'rendition', key: `videos/${ID}/720.mp4`, width: 1280, height: 720},
        ],
        posterKey: `videos/${ID}/poster.jpg`,
        duration: 61.23,
        aspectRatio: 1.7778,
      },
      unset: ['error'],
    })
  })

  it('wins over an upload error recorded after the files were already sent', () => {
    // The Studio lost its connection after the Worker had started processing.
    const change = next({status: 'failed', uploadId: ID, error: 'Connection lost.'}, succeeded)
    expect(change?.set.status).toBe('ready')
  })

  it('changes nothing once the video is ready', () => {
    expect(next({status: 'ready', uploadId: ID}, succeeded)).toBeUndefined()
  })
})

describe('processingFailed', () => {
  it('tells the Designer what to do, naming the run for the Developer', () => {
    const change = next(
      {status: 'processing', uploadId: ID},
      {type: 'processingFailed', uploadId: ID, reason: 'unreadable', run: '42'},
    )
    expect(change?.set.status).toBe('failed')
    expect(change?.set.error).toMatch(/couldn’t be read as a video.*\(run 42\)$/)
  })

  it('has a message for every reason', () => {
    const messages = (['unreadable', 'masterMissing', 'unexpected'] as const).map(
      (reason) =>
        next({status: 'processing', uploadId: ID}, {type: 'processingFailed', uploadId: ID, reason})
          ?.set.error,
    )
    expect(messages).toEqual([
      expect.stringMatching(/couldn’t be read/),
      expect.stringMatching(/upload didn’t finish/),
      expect.stringMatching(/failed/),
    ])
  })

  it('never hides a finished video', () => {
    const failed = {type: 'processingFailed', uploadId: ID, reason: 'unexpected'} as const
    expect(next({status: 'ready', uploadId: ID}, failed)).toBeUndefined()
  })
})

describe('processingStopped', () => {
  const stopped = {type: 'processingStopped', uploadId: ID, run: '7'} as const

  it('marks a video still waiting as failed', () => {
    expect(next({status: 'processing', uploadId: ID}, stopped)?.set.error).toMatch(
      /stopped unexpectedly.*\(run 7\)$/,
    )
    expect(next({status: 'uploading', uploadId: ID}, stopped)?.set.status).toBe('failed')
  })

  it('keeps a more precise failure, and a finished video', () => {
    const precise = {status: 'failed', uploadId: ID, error: 'Unreadable'} as const
    expect(next(precise, stopped)).toBeUndefined()
    expect(next({status: 'ready', uploadId: ID}, stopped)).toBeUndefined()
  })
})
