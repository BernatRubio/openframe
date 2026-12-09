import {describe, expect, it} from 'vitest'
import {
  bookProblem,
  formatPeriod,
  hasCaptionContent,
  MAX_MASTER_BYTES,
  masterContentType,
  masterProblem,
  periodProblem,
  projectTypeProblem,
  slideshowProblem,
  videoProblem,
} from './rules'

describe('hasCaptionContent', () => {
  it('is false for a missing or blank Caption', () => {
    expect(hasCaptionContent(undefined)).toBe(false)
    expect(hasCaptionContent({})).toBe(false)
    expect(hasCaptionContent({title: '  ', credits: [], links: []})).toBe(false)
  })

  it('is true when any field is filled', () => {
    expect(hasCaptionContent({title: 'Untitled'})).toBe(true)
    expect(hasCaptionContent({year: 2024})).toBe(true)
    expect(hasCaptionContent({credits: [{role: 'Photo', name: 'A'}]})).toBe(true)
    expect(hasCaptionContent({links: [{label: 'x', url: 'https://x.org'}]})).toBe(true)
  })
})

describe('periodProblem', () => {
  it('accepts an ongoing period or one that ends after it starts', () => {
    expect(periodProblem({start: '2020-03-01'})).toBeUndefined()
    expect(periodProblem({start: '2020-03-01', end: '2023-01-01'})).toBeUndefined()
  })

  it('ignores the day, so a period can start and end in the same month', () => {
    expect(periodProblem({start: '2020-03-20', end: '2020-03-02'})).toBeUndefined()
  })

  it('rejects an end before the start, even within the same year', () => {
    expect(periodProblem({start: '2023-01-01', end: '2020-06-01'})).toMatch(/before/)
    expect(periodProblem({start: '2023-05-01', end: '2023-04-01'})).toMatch(/before/)
  })
})

describe('formatPeriod', () => {
  it('shows months and years, and "present" when ongoing', () => {
    expect(formatPeriod({start: '2023-03-15'})).toBe('Mar 2023–present')
    expect(formatPeriod({start: '2020-01-01', end: '2021-12-31'})).toBe('Jan 2020–Dec 2021')
  })

  it('is undefined until there is a start', () => {
    expect(formatPeriod(undefined)).toBeUndefined()
    expect(formatPeriod({end: '2021-12-01'})).toBeUndefined()
  })
})

describe('slideshowProblem', () => {
  it('treats an empty Slideshow as absent', () => {
    expect(slideshowProblem(undefined)).toBeUndefined()
    expect(slideshowProblem({images: []})).toBeUndefined()
  })

  it('rejects a Caption with no images to show', () => {
    expect(slideshowProblem({images: [], caption: {title: 'Series'}})).toMatch(/image/)
  })

  it('accepts images with or without a Caption', () => {
    expect(slideshowProblem({images: [{asset: {_ref: 'image-1'}}]})).toBeUndefined()
  })
})

describe('bookProblem', () => {
  it('treats an empty Book as absent', () => {
    expect(bookProblem(undefined)).toBeUndefined()
    expect(bookProblem({})).toBeUndefined()
  })

  it('rejects a Caption with no PDF', () => {
    expect(bookProblem({caption: {title: 'Catalogue'}})).toMatch(/PDF/)
  })

  it('accepts a PDF', () => {
    expect(bookProblem({pdf: {asset: {_ref: 'file-1-pdf'}}})).toBeUndefined()
  })
})

describe('videoProblem', () => {
  it('warns until the video is ready', () => {
    expect(videoProblem(undefined)).toMatch(/won't appear/)
    expect(videoProblem({status: 'processing'})).toMatch(/won't appear/)
    expect(videoProblem({status: 'failed'})).toMatch(/won't appear/)
  })

  it('is fine once ready', () => {
    expect(videoProblem({status: 'ready'})).toBeUndefined()
  })
})

describe('projectTypeProblem', () => {
  const allowed = ['installation', 'film']

  it('accepts a listed value or no value (required-ness is checked separately)', () => {
    expect(projectTypeProblem('film', allowed)).toBeUndefined()
    expect(projectTypeProblem(undefined, allowed)).toBeUndefined()
  })

  it('flags a value that is no longer in the list', () => {
    expect(projectTypeProblem('retired-type', allowed)).toMatch(/no longer/)
  })
})

describe('masterProblem', () => {
  const file = (size: number, name = 'film.mov', type = 'video/quicktime') => ({name, size, type})

  it('accepts a video up to exactly 5 GiB', () => {
    expect(masterProblem(file(MAX_MASTER_BYTES))).toBeUndefined()
  })

  it('refuses a larger one, suggesting a lighter export', () => {
    expect(masterProblem(file(MAX_MASTER_BYTES + 1))).toMatch(/ProRes 422 LT/)
  })

  it('refuses an empty file, or one that isn’t a video', () => {
    expect(masterProblem(file(0))).toMatch(/empty/)
    expect(masterProblem(file(10, 'still.png', 'image/png'))).toMatch(/isn’t a video/)
  })
})

describe('masterContentType', () => {
  it('uses the type the browser reports', () => {
    expect(masterContentType({name: 'a.mp4', size: 1, type: 'video/MP4'})).toBe('video/mp4')
  })

  it('falls back on the extension when the browser doesn’t know', () => {
    expect(masterContentType({name: 'Final.v2.MOV', size: 1, type: ''})).toBe('video/quicktime')
    expect(masterContentType({name: 'cut.mkv', size: 1, type: ''})).toBe('video/x-matroska')
  })

  it('is undefined for anything else', () => {
    expect(masterContentType({name: 'notes.txt', size: 1, type: 'text/plain'})).toBeUndefined()
    expect(masterContentType({name: 'noextension', size: 1, type: ''})).toBeUndefined()
  })
})
