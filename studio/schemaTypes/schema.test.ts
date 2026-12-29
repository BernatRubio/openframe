// Validates sample documents against the real schema, the way the Studio does, so each test checks a rule
// and that its type actually uses it.
import {validateDocument} from '@sanity/validation'
import {createSchema, type Path, type SanityDocument} from 'sanity'
import {describe, expect, it} from 'vitest'
import {schemaTypes} from '.'

const schema = createSchema({name: 'default', types: schemaTypes})
// Custom rules only run with a client. None of ours queries, so it never answers.
const client = {withConfig: () => client, fetch: async () => null, config: () => ({})}

/**
 * The messages Sanity shows for a document, at exactly `path` (e.g. "book" or "jobs[0].period"). Fails if any
 * check couldn't run, e.g. a rule that throws: it would leave a message on its own path, which a test about
 * another path wouldn't see.
 */
async function messagesAt(document: Record<string, unknown>, path: string, level?: string) {
  const {markers, complete} = await validateDocument({
    document: {_id: 'd1', _rev: 'r', _createdAt: '', _updatedAt: '', ...document} as SanityDocument,
    schema: schema as never,
    client: client as never,
    // Whether referenced assets exist, and are of the right type, is Sanity's check against the real dataset,
    // not one of our rules: here every reference exists, and its type isn't looked up. (Asking the client
    // would also make Sanity wait 250 ms per document to batch the lookups.)
    getDocumentExists: async () => true,
    validateReferenceTypes: false,
  })
  expect(
    complete,
    `Validation was inconclusive:\n${markers.map((m) => `${pathText(m.path)}: ${m.message}`).join('\n')}`,
  ).toBe(true)
  return markers
    .filter((m) => pathText(m.path) === path && (!level || m.level === level))
    .map((m) => m.message)
}

const pathText = (path: Path) =>
  path
    .map((p, i) =>
      typeof p === 'number'
        ? `[${p}]`
        : typeof p === 'string'
          ? `${i ? '.' : ''}${p}`
          : `[${'_key' in p ? p._key : p.join(':')}]`,
    )
    .join('')

const project = (fields: Record<string, unknown>) => ({_type: 'project', ...fields})

describe('Book', () => {
  it('is fine empty or with a PDF', async () => {
    expect(await messagesAt(project({book: {_type: 'book'}}), 'book')).toEqual([])
    const withPdf = {
      _type: 'book',
      pdf: {asset: {_ref: 'file-1-pdf'}},
      caption: {title: 'Catalogue'},
    }
    expect(await messagesAt(project({book: withPdf}), 'book')).toEqual([])
  })

  it('asks for the PDF when its Caption says anything, even only a year or a credit', async () => {
    for (const caption of [
      {year: 2024},
      {credits: [{_type: 'credit', _key: 'c1', role: 'Photography', name: 'A'}]},
    ]) {
      const book = {_type: 'book', caption: {_type: 'caption', ...caption}}
      expect(await messagesAt(project({book}), 'book')).toEqual([
        expect.stringMatching(/Upload the PDF/),
      ])
    }
  })

  it('treats a Caption of blank text as empty', async () => {
    const book = {_type: 'book', caption: {_type: 'caption', title: '  ', links: []}}
    expect(await messagesAt(project({book}), 'book')).toEqual([])
  })
})

describe('Slideshow', () => {
  it('asks for an image when it has a Caption', async () => {
    const slideshow = {_type: 'slideshow', images: [], caption: {title: 'Series'}}
    expect(await messagesAt(project({slideshow}), 'slideshow')).toEqual([
      expect.stringMatching(/at least one image/),
    ])
  })

  it('is fine empty or with images', async () => {
    const images = [{_type: 'image', _key: 'i1', asset: {_ref: 'image-1'}}]
    expect(await messagesAt(project({slideshow: {_type: 'slideshow'}}), 'slideshow')).toEqual([])
    expect(
      await messagesAt(
        project({slideshow: {_type: 'slideshow', images, caption: {title: 'S'}}}),
        'slideshow',
      ),
    ).toEqual([])
  })
})

describe('Project type', () => {
  it('flags a type that is no longer in the list, saying what to do', async () => {
    expect(await messagesAt(project({type: 'retired-type'}), 'type')).toContainEqual(
      expect.stringMatching(/no longer a Project type. Pick one from the list/),
    )
    expect(await messagesAt(project({type: 'installation'}), 'type')).toEqual([])
  })
})

describe('Alt text', () => {
  const withImage = (image: object) =>
    project({visualMedia: [{_type: 'image', _key: 'i1', ...image}]})
  const asset = {_ref: 'image-1-1x1-jpg'}
  const path = 'visualMedia[i1].alt'

  it('warns, without blocking, when an uploaded image has none', async () => {
    for (const alt of [undefined, '  ']) {
      expect(await messagesAt(withImage({asset, alt}), path, 'warning')).toHaveLength(1)
      expect(await messagesAt(withImage({asset, alt}), path, 'error')).toEqual([])
    }
  })

  it('is fine once written, or before there is an image', async () => {
    expect(await messagesAt(withImage({asset, alt: 'A coat on a chair'}), path)).toEqual([])
    expect(await messagesAt(withImage({}), path)).toEqual([])
    expect(
      await messagesAt(project({manifesto: {_type: 'manifesto'}}), 'manifesto.image.alt'),
    ).toEqual([])
  })
})

describe('Images in a list', () => {
  const empty = [{_type: 'image', _key: 'i1'}]
  const uploaded = [{_type: 'image', _key: 'i1', asset: {_ref: 'image-1-1x1-jpg'}}]
  const refusal = [expect.stringMatching(/has no image/)]

  it('refuses an entry without a file in the Visual Media', async () => {
    expect(await messagesAt(project({visualMedia: empty}), 'visualMedia[i1]')).toEqual(refusal)
    expect(await messagesAt(project({visualMedia: uploaded}), 'visualMedia[i1]')).toEqual([])
  })

  it('refuses one in a Slideshow', async () => {
    const inSlideshow = (images: object[]) => project({slideshow: {_type: 'slideshow', images}})
    expect(await messagesAt(inSlideshow(empty), 'slideshow.images[i1]')).toEqual(refusal)
    expect(await messagesAt(inSlideshow(uploaded), 'slideshow.images[i1]')).toEqual([])
  })
})

describe('Video', () => {
  const withVideo = (video: object) =>
    project({visualMedia: [{_type: 'video', _key: 'v1', ...video}]})

  it('warns that a video won’t appear on the site until it is ready', async () => {
    for (const status of [undefined, 'processing', 'failed']) {
      expect(await messagesAt(withVideo({status}), 'visualMedia[v1]', 'warning')).toEqual([
        expect.stringMatching(/won't appear on the site/),
      ])
    }
    expect(await messagesAt(withVideo({status: 'ready'}), 'visualMedia[v1]', 'warning')).toEqual([])
  })
})

describe('Job period', () => {
  const cv = (period: object) => ({
    _type: 'cv',
    jobs: [{_type: 'job', _key: 'j1', title: 'Designer', period: {_type: 'period', ...period}}],
  })

  it('refuses an end before the start, ignoring the day', async () => {
    expect(
      await messagesAt(cv({start: '2023-05-01', end: '2023-04-30'}), 'jobs[j1].period'),
    ).toEqual([expect.stringMatching(/can't be before the start/)])
    expect(
      await messagesAt(cv({start: '2020-03-20', end: '2020-03-02'}), 'jobs[j1].period'),
    ).toEqual([])
    expect(await messagesAt(cv({start: '2020-03-01'}), 'jobs[j1].period')).toEqual([])
  })

  it('applies to Education too', async () => {
    const document = {
      _type: 'cv',
      education: [
        {
          _type: 'education',
          _key: 'e1',
          period: {_type: 'period', start: '2019-09-01', end: '2018-06-01'},
        },
      ],
    }
    expect(await messagesAt(document, 'education[e1].period')).toEqual([
      expect.stringMatching(/can't be before the start/),
    ])
  })

  it('is still required', async () => {
    const document = {_type: 'cv', jobs: [{_type: 'job', _key: 'j1', title: 'Designer'}]}
    expect(await messagesAt(document, 'jobs[j1].period')).toEqual(['Required'])
  })
})
