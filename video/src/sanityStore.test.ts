import {createClient, type SanityClient} from '@sanity/client'
import {evaluate, parse} from 'groq-js'
import {describe, expect, it} from 'vitest'
import {sanityStore} from './index.ts'
import type {StoreClient} from './sanityStore.ts'

const ID = '3b241101-e2bb-4255-8caf-4136c566a962'

const dataset = [
  {
    _id: 'drafts.p1',
    _rev: 'r1',
    _type: 'project',
    visualMedia: [
      {_type: 'image', _key: 'img'},
      {_type: 'video', _key: 'v1', uploadId: ID, status: 'uploading', caption: {title: 'Film'}},
      {_type: 'video', _key: 'v2', uploadId: 'someone-else'},
      {_type: 'video', _key: 'x"].status', uploadId: ID, status: 'uploading'},
    ],
  },
  {
    _id: 'p2',
    _rev: 'r2',
    _type: 'project',
    visualMedia: [{_type: 'video', _key: 'v1', uploadId: 'other'}],
  },
  {_id: 'cv', _rev: 'r3', _type: 'cv'},
]

/**
 * A real client that never reaches the network: queries run on `dataset` with groq-js (Sanity's own GROQ
 * engine), and committed transactions are kept, serialized, in `committed`.
 */
function offlineClient({commitError}: {commitError?: object} = {}) {
  const real = createClient({projectId: 'p', dataset: 'd', apiVersion: '2025-02-19', useCdn: true})
  const configs: object[] = []
  const committed: unknown[] = []
  const configured = real.withConfig({}) as SanityClient
  configured.fetch = (async (query: string, params: Record<string, unknown>) =>
    (await evaluate(parse(query), {dataset, params})).get()) as SanityClient['fetch']
  configured.transaction = (() => {
    const transaction = real.transaction()
    transaction.commit = (async () => {
      if (commitError) throw commitError
      committed.push(transaction.serialize())
      return {}
    }) as typeof transaction.commit
    return transaction
  }) as SanityClient['transaction']
  // Typed as the interface, not cast to the class: a client from another copy of @sanity/client is just as
  // foreign to a `SanityClient` parameter as this object is. `configured` is a real client, so its fit is checked too.
  const client = {
    withConfig: (config: object) => (configs.push(config), configured),
  } satisfies StoreClient
  return {client, configs, committed}
}

describe('sanityStore', () => {
  it('finds every version holding the Upload, with just its videos', async () => {
    const {client} = offlineClient()
    await expect(sanityStore(client).find(ID)).resolves.toEqual([
      {
        id: 'drafts.p1',
        rev: 'r1',
        videos: [{key: 'v1', video: {status: 'uploading', uploadId: ID}}],
      },
    ])
  })

  it('reads drafts and releases, straight from the API', async () => {
    const {client, configs} = offlineClient()
    await sanityStore(client).find(ID)
    expect(configs).toContainEqual(expect.objectContaining({perspective: 'raw', useCdn: false}))
  })

  it('writes each document only if it is unchanged, addressing videos by key', async () => {
    const {client, committed} = offlineClient()
    const result = await sanityStore(client).write([
      {
        id: 'drafts.p1',
        rev: 'r1',
        videos: [{key: 'v1', change: {set: {status: 'processing'}, unset: ['error']}}],
      },
    ])
    expect(result).toBe('written')
    expect(committed).toEqual([
      [
        {
          patch: {
            id: 'drafts.p1',
            ifRevisionID: 'r1',
            set: {'visualMedia[_key=="v1"].status': 'processing'},
            unset: ['visualMedia[_key=="v1"].error'],
          },
        },
      ],
    ])
  })

  it('reports a document that changed since it was read', async () => {
    const {client} = offlineClient({commitError: {statusCode: 409}})
    const write = [{id: 'p1', rev: 'old', videos: [{key: 'v1', change: {set: {}, unset: []}}]}]
    await expect(sanityStore(client).write(write)).resolves.toBe('conflict')
  })
})
