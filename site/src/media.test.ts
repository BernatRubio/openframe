import {expect, it} from 'vitest'
import {mediaOf} from './media.ts'

const off = {caption: null, showInDiscipline: null, showOnHomepage: null, onlyIn: null}
const picture = (width: number, height: number) => ({
  asset: {_ref: `image-a-${width}x${height}-jpg`, _type: 'reference' as const},
  crop: null,
  hotspot: null,
  alt: null,
  dimensions: {width, height},
  lqip: null,
})
const noPicture = {asset: null, crop: null, hotspot: null, alt: null, dimensions: null, lqip: null}
const noVideo = {status: null, aspectRatio: null, sources: null, posterKey: null, poster: null}
const image = {...off, ...noVideo, _type: 'image' as const}
const video = {
  ...off,
  ...noPicture,
  ...noVideo,
  _type: 'video' as const,
}
const sources = [
  {_key: '1080', _type: 'rendition' as const, key: 'videos/a/1080.mp4'},
  {_key: '720', _type: 'rendition' as const, key: 'videos/a/720.mp4'},
]
const rendered = {
  ratio: 0.7,
  cover: {src: '/books/a/cover.webp', srcset: '/books/a/cover.webp 600w'},
  pages: [{src: '/books/a/1.webp', alt: 'Page 1'}],
}

it('lists the Book, then media in Studio order, then the Slideshow', () => {
  const media = mediaOf({
    disciplineIds: ['fashion', 'editorial'],
    visualMedia: [
      {...video, _key: 'v', status: 'ready', aspectRatio: 1.5, sources, showInDiscipline: true},
      {...image, ...picture(200, 100), _key: 'i', showOnHomepage: true},
    ],
    slideshow: {...off, images: [{_key: 's', ...picture(100, 200)}]},
    book: {...off, rendered, showInDiscipline: true, onlyIn: ['editorial']},
  })
  expect(media.map(({key, kind, ratio}) => [key, kind, ratio])).toEqual([
    ['book', 'book', 0.7],
    ['v', 'video', 1.5],
    ['i', 'image', 2],
    ['slideshow', 'slideshow', 0.5],
  ])
  expect(media[0]?.still).toEqual({cover: rendered.cover})
  expect(media[1]).toMatchObject({sources: ['videos/a/1080.mp4', 'videos/a/720.mp4']})
  expect(media.map((m) => [m.disciplineIds, m.showOnHomepage])).toEqual([
    [['editorial'], false],
    [['fashion', 'editorial'], false],
    [[], true],
    [[], false],
  ])
})

it('uses the proportions left after the Designer’s crop', () => {
  const crop = {_type: 'sanity.imageCrop' as const, left: 0.25, right: 0.25, top: 0, bottom: 0}
  const [media] = mediaOf({
    disciplineIds: ['fashion', 'editorial'],
    visualMedia: [{...image, ...picture(200, 100), crop, _key: 'i'}],
    slideshow: null,
    book: null,
  })
  expect(media?.ratio).toBe(1)
})

it('leaves out empty media and videos that aren’t ready', () => {
  const media = mediaOf({
    disciplineIds: ['fashion', 'editorial'],
    visualMedia: [
      {...image, ...noPicture, _key: 'i'},
      {...video, _key: 'v', status: 'processing'},
    ],
    slideshow: {...off, images: []},
    book: {...off, rendered: null},
  })
  expect(media).toEqual([])
})

it('shows a video as the Designer’s Poster, else as the automatic one', () => {
  const poster = picture(200, 100)
  const ready = {...video, status: 'ready' as const, sources}
  const media = mediaOf({
    disciplineIds: [],
    visualMedia: [
      {...ready, _key: 'own', poster, posterKey: 'videos/a/poster.jpg'},
      // What Sanity keeps when the Designer removes a Poster: the field, without its image.
      {...ready, _key: 'removed', poster: noPicture, posterKey: 'videos/a/poster.jpg'},
      {...ready, _key: 'none'},
    ],
    slideshow: null,
    book: null,
  })
  expect(media.map(({still}) => still)).toEqual([
    {image: poster},
    {key: 'videos/a/poster.jpg'},
    undefined,
  ])
})

it('handles a Project without media', () => {
  expect(mediaOf({disciplineIds: null, visualMedia: null, slideshow: null, book: null})).toEqual([])
})
