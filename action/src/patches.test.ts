import {describe, expect, it} from 'vitest'
import {failedPatches, processingPatches, readyPatches, type Target} from './patches.ts'

const draft: Target = {
  _id: 'drafts.p1',
  _rev: 'r1',
  videos: [
    {_key: 'aaa', status: 'uploading'},
    {_key: 'bbb', status: 'ready'},
  ],
}
const published: Target = {_id: 'p1', _rev: 'r2', videos: [{_key: 'aaa', status: 'processing'}]}

describe('processingPatches', () => {
  it('moves only videos still uploading, guarded by revision', () => {
    expect(processingPatches([draft, published])).toEqual([
      {
        id: 'drafts.p1',
        rev: 'r1',
        set: {'visualMedia[_key=="aaa"].status': 'processing'},
        unset: ['visualMedia[_key=="aaa"].error'],
        items: 1,
      },
    ])
  })
})

describe('readyPatches', () => {
  it('records the Renditions on every version holding the upload', () => {
    const patches = readyPatches([draft, published], {
      sources: [
        {name: '1080', key: 'videos/u/1080.mp4', width: 1920, height: 1080},
        {name: '720', key: 'videos/u/720.mp4', width: 1280, height: 720},
      ],
      posterKey: 'videos/u/poster.jpg',
      duration: 61.23456,
      aspectRatio: 1920 / 1080,
    })
    expect(patches.map((p) => [p.id, p.items])).toEqual([
      ['drafts.p1', 2],
      ['p1', 1],
    ])
    expect(patches[1].set).toEqual({
      'visualMedia[_key=="aaa"].status': 'ready',
      'visualMedia[_key=="aaa"].sources': [
        {_key: '1080', _type: 'rendition', key: 'videos/u/1080.mp4', width: 1920, height: 1080},
        {_key: '720', _type: 'rendition', key: 'videos/u/720.mp4', width: 1280, height: 720},
      ],
      'visualMedia[_key=="aaa"].posterKey': 'videos/u/poster.jpg',
      'visualMedia[_key=="aaa"].duration': 61.23,
      'visualMedia[_key=="aaa"].aspectRatio': 1.7778,
    })
    expect(patches[1].unset).toEqual(['visualMedia[_key=="aaa"].error'])
  })

  it('patches nothing when no document holds the upload any more', () => {
    expect(readyPatches([], {sources: [], posterKey: 'k', duration: 1, aspectRatio: 1})).toEqual([])
  })
})

describe('failedPatches', () => {
  it('marks only the videos the condition allows', () => {
    const patches = failedPatches([draft, published], 'Oops', (s) => s !== 'ready')
    expect(patches.map((p) => p.set)).toEqual([
      {'visualMedia[_key=="aaa"].status': 'failed', 'visualMedia[_key=="aaa"].error': 'Oops'},
      {'visualMedia[_key=="aaa"].status': 'failed', 'visualMedia[_key=="aaa"].error': 'Oops'},
    ])
  })

  it('never splices an unexpected key into a patch path', () => {
    const odd: Target = {_id: 'p2', _rev: 'r', videos: [{_key: 'x"].status', status: 'uploading'}]}
    expect(failedPatches([odd], 'Oops', () => true)).toEqual([])
  })
})
