import {describe, expect, it} from 'vitest'
import {isUploadId, masterKey, newUploadId} from './index.ts'

describe('upload IDs', () => {
  it('makes IDs that pass its own check, each one new', () => {
    const [a, b] = [newUploadId(), newUploadId()]
    expect(isUploadId(a)).toBe(true)
    expect(a).not.toBe(b)
  })

  it('refuses anything that could reach outside the Upload’s own keys', () => {
    for (const value of [
      '',
      '../videos/x',
      `${newUploadId()}/x`,
      newUploadId().toUpperCase(),
      42,
    ]) {
      expect(isUploadId(value)).toBe(false)
    }
  })

  it('names where the Master is stored', () => {
    expect(masterKey('3b241101-e2bb-4255-8caf-4136c566a962')).toBe(
      'masters/3b241101-e2bb-4255-8caf-4136c566a962',
    )
  })
})
