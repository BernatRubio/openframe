import {describe, expect, it} from 'vitest'
import {videoUrl} from './videoState'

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
