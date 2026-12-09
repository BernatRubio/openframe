import {describe, expect, it} from 'vitest'
import {displayState, videoUrl} from './videoState'

describe('videoUrl', () => {
  it('joins the base and the key with one slash', () => {
    expect(videoUrl('https://pub-x.r2.dev', 'videos/a/1080.mp4')).toBe(
      'https://pub-x.r2.dev/videos/a/1080.mp4',
    )
    expect(videoUrl('https://media.example.org/', '/videos/a/poster.jpg')).toBe(
      'https://media.example.org/videos/a/poster.jpg',
    )
  })

  it('is undefined without a base or a key', () => {
    expect(videoUrl(undefined, 'videos/a/1080.mp4')).toBeUndefined()
    expect(videoUrl('https://pub-x.r2.dev', undefined)).toBeUndefined()
  })
})

describe('displayState', () => {
  const uploading = {status: 'uploading', uploadId: 'u1'} as const

  it('shows nothing to report before the first upload', () => {
    expect(displayState(undefined, undefined)).toEqual({kind: 'empty'})
    expect(displayState({}, undefined)).toEqual({kind: 'empty'})
  })

  it('follows an upload running in this window', () => {
    expect(
      displayState(uploading, {uploadId: 'u1', phase: 'sending', loaded: 25, total: 100}),
    ).toEqual({kind: 'sending', progress: 0.25})
    expect(displayState(uploading, {uploadId: 'u1', phase: 'starting'})).toEqual({
      kind: 'starting',
    })
    expect(displayState(uploading, {uploadId: 'u1', phase: 'started'})).toEqual({
      kind: 'processing',
    })
    expect(displayState(uploading, {uploadId: 'u1', phase: 'failed', error: 'Offline'})).toEqual({
      kind: 'failed',
      error: 'Offline',
    })
  })

  it('calls an upload interrupted when this window isn’t running it', () => {
    expect(displayState(uploading, undefined)).toEqual({kind: 'interrupted'})
    // A previous file's upload, replaced since.
    expect(displayState(uploading, {uploadId: 'old', phase: 'started'})).toEqual({
      kind: 'interrupted',
    })
  })

  it('trusts the stored status once the Action has taken over', () => {
    const started = {uploadId: 'u1', phase: 'started'} as const
    expect(displayState({status: 'processing', uploadId: 'u1'}, started)).toEqual({
      kind: 'processing',
    })
    expect(displayState({status: 'ready', uploadId: 'u1'}, started)).toEqual({kind: 'ready'})
    expect(displayState({status: 'failed', error: 'Unreadable'}, undefined)).toEqual({
      kind: 'failed',
      error: 'Unreadable',
    })
  })
})
