import {disciplinesShowing} from 'studio/placement'
import type {Caption, ProjectsQueryResult} from 'studio/types'

type Project = ProjectsQueryResult[number]
export type SiteImage = NonNullable<NonNullable<Project['manifesto']>['image']>

/** A Book's pages as images, in reading order (ADR-0009). */
export type RenderedBook = {
  /** Width ÷ height of one page */
  ratio: number
  /** The first page, also in a small size. */
  cover: {src: string; srcset: string}
  pages: {src: string; alt: string}[]
}

/** The picture that stands for a piece of media: from Sanity, a file in R2 or a Book's cover. */
export type Still = {image: SiteImage} | {key: string} | {cover: RenderedBook['cover']}

type Content =
  | {kind: 'image'; image: SiteImage}
  | {
      kind: 'video'
      /** R2 keys, largest first. */
      sources: string[]
    }
  | {kind: 'slideshow'; images: SiteImage[]}
  | {kind: 'book'; pages: RenderedBook['pages']}

/** A piece of a Project's media: an image, a video, its Slideshow or its Book. */
export type Media = Content & {
  key: string
  /** Width ÷ height */
  ratio: number
  /** Missing when a video has no Poster. */
  still: Still | undefined
  caption: Caption | null
  /** The Disciplines whose sections show it. */
  disciplineIds: string[]
  showOnHomepage: boolean
}

/** The image's size in pixels once the Designer's crop is applied. */
export function croppedSize({dimensions, crop}: Pick<SiteImage, 'dimensions' | 'crop'>) {
  if (!dimensions?.width || !dimensions.height) return undefined
  const {left = 0, right = 0, top = 0, bottom = 0} = crop ?? {}
  return {
    width: Math.round(dimensions.width * (1 - left - right)),
    height: Math.round(dimensions.height * (1 - top - bottom)),
  }
}

/** Width ÷ height, once cropped. */
export const ratioOf = (image: SiteImage) => {
  const size = croppedSize(image)
  return size ? size.width / size.height : 1
}

/** Everything a Project can show: its Book, then the rest in Studio order. Leaves out empty media and what isn't ready to show. */
export function mediaOf({
  disciplineIds,
  visualMedia,
  slideshow,
  book,
}: Pick<Project, 'disciplineIds' | 'visualMedia' | 'slideshow'> & {
  book: (Omit<NonNullable<Project['book']>, 'pdf'> & {rendered: RenderedBook | null}) | null
}): Media[] {
  const media: Media[] = []
  const add = (
    key: string,
    ratio: number,
    still: Still | undefined,
    item: {
      caption: Caption | null
      showInDiscipline: boolean | null
      showOnHomepage: boolean | null
      onlyIn: string[] | null
    },
    content: Content,
  ) =>
    media.push({
      ...content,
      key,
      ratio,
      still,
      caption: item.caption,
      disciplineIds: item.showInDiscipline
        ? disciplinesShowing(item.onlyIn, disciplineIds ?? [])
        : [],
      showOnHomepage: item.showOnHomepage === true,
    })

  if (book?.rendered) {
    const {ratio, cover, pages} = book.rendered
    add('book', ratio, {cover}, book, {kind: 'book', pages})
  }
  for (const item of visualMedia ?? []) {
    if (item._type === 'video') {
      const sources = (item.sources ?? []).flatMap(({key}) => key ?? [])
      if (item.status !== 'ready' || sources.length === 0) continue
      const {poster, posterKey} = item
      // The Designer's own Poster replaces the automatic one (ADR-0003).
      const still = poster?.asset ? {image: poster} : posterKey ? {key: posterKey} : undefined
      add(item._key, item.aspectRatio || 1, still, item, {kind: 'video', sources})
    } else if (item.asset) {
      add(item._key, ratioOf(item), {image: item}, item, {kind: 'image', image: item})
    }
  }
  if (slideshow?.images?.[0]) {
    const {images} = slideshow
    add('slideshow', ratioOf(images[0]), {image: images[0]}, slideshow, {kind: 'slideshow', images})
  }
  return media
}
