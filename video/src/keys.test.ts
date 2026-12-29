import {expect, it} from 'vitest'
import {publicUrl} from './keys.ts'

it('joins the bucket’s address and the key with one slash', () => {
  const url = 'https://media.example.org/videos/a/1080.mp4'
  expect(publicUrl('https://media.example.org', 'videos/a/1080.mp4')).toBe(url)
  expect(publicUrl('https://media.example.org/', '/videos/a/1080.mp4')).toBe(url)
})
