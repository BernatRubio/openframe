import {disciplinesShowing} from 'studio/placement'
import type {Caption, ProjectsQueryResult} from 'studio/types'

type Project = ProjectsQueryResult[number]
export type SiteImage = NonNullable<NonNullable<Project['manifesto']>['image']>

type Content =
  | {kind: 'image'; image: SiteImage}
  | {
      kind: 'video'
      /** R2 keys, largest first. */
      sources: string[]
      poster: SiteImage | null
      posterKey: string | null
    }
  | {kind: 'slideshow'; images: SiteImage[]}
  | {kind: 'book'}

/** A piece of a Project's media: an image, a video, its Slideshow or its Book. */
export type Media = Content & {
  key: string
  /** Width ÷ height */
  ratio: number
  caption: Caption | null
  /** The Disciplines whose sections show it. */
  disciplineIds: string[]
  showOnHomepage: boolean
}

// shortcut: a PDF's page size isn't stored, so every Book is 3:4 until the Book viewer reads the real one.
const BOOK_RATIO = 3 / 4

/** The image's size in pixels once the Designer's crop is applied. */
export function croppedSize({dimensions, crop}: Pick<SiteImage, 'dimensions' | 'crop'>) {
  if (!dimensions?.width || !dimensions.height) return undefined
  const {left = 0, right = 0, top = 0, bottom = 0} = crop ?? {}
  return {
    width: Math.round(dimensions.width * (1 - left - right)),
    height: Math.round(dimensions.height * (1 - top - bottom)),
  }
}

const ratioOf = (image: SiteImage) => {
  const size = croppedSize(image)
  return size ? size.width / size.height : 1
}

/** Everything a Project can show, in Studio order. Leaves out empty media and videos that aren't ready. */
export function mediaOf({
  disciplineIds,
  visualMedia,
  slideshow,
  book,
}: Pick<Project, 'disciplineIds' | 'visualMedia' | 'slideshow' | 'book'>): Media[] {
  const media: Media[] = []
  const add = (
    key: string,
    ratio: number,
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
      caption: item.caption,
      disciplineIds: item.showInDiscipline
        ? disciplinesShowing(item.onlyIn, disciplineIds ?? [])
        : [],
      showOnHomepage: item.showOnHomepage === true,
    })

  for (const item of visualMedia ?? []) {
    if (item._type === 'video') {
      const sources = (item.sources ?? []).flatMap(({key}) => key ?? [])
      if (item.status !== 'ready' || sources.length === 0) continue
      const {poster, posterKey} = item
      add(item._key, item.aspectRatio || 1, item, {kind: 'video', sources, poster, posterKey})
    } else if (item.asset) {
      add(item._key, ratioOf(item), item, {kind: 'image', image: item})
    }
  }
  if (slideshow?.images?.[0]) {
    const {images} = slideshow
    add('slideshow', ratioOf(images[0]), slideshow, {kind: 'slideshow', images})
  }
  if (book?.hasPdf) add('book', BOOK_RATIO, book, {kind: 'book'})
  return media
}
