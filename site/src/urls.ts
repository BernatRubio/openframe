import {createImageUrlBuilder} from '@sanity/image-url'
import {SANITY_DATASET, SANITY_PROJECT_ID, VIDEO_BASE_URL} from 'astro:env/server'
import {publicUrl} from 'video'
import {croppedSize, type Media, type SiteImage} from './media.ts'

const builder = createImageUrlBuilder({projectId: SANITY_PROJECT_ID, dataset: SANITY_DATASET})

const WIDTHS = [400, 800, 1200, 1600, 2000, 2400]

/**
 * The `sizes` of images in the middle column. On wide windows that's only half the window, but photos matter most
 * here: asking for twice as much keeps fine detail when the browser shrinks them.
 */
export const MIDDLE_SIZES = '100vw'

/** The same on a Project's page, where they're at most 85% of the window's height (see its CSS). */
export const fittedSizes = (ratio: number) => `min(100vw, ${Math.round(170 * ratio)}vh)`

/** A resized version, with the Designer's crop, in the best format the browser takes. */
export const imageUrl = (image: SiteImage, width: number) =>
  // Sanity's default quality smooths the grain and texture out of photos, most of all in AVIF.
  builder.image(image).width(width).fit('max').auto('format').quality(90).url()

/** Every width worth offering, never larger than the original. */
export function srcset(image: SiteImage) {
  const original = croppedSize(image)?.width ?? Infinity
  const widths = WIDTHS.filter((width) => width < original)
  if (original < WIDTHS.at(-1)!) widths.push(original)
  return widths.map((width) => `${imageUrl(image, width)} ${width}w`).join(', ')
}

/** The public address of a Rendition or a Poster (ADR-0003). */
export const r2Url = (key: string) => publicUrl(VIDEO_BASE_URL, key)

/**
 * The picture shown with a shared link: the first in `media` with a full address, which previews need.
 * shortcut: skips Books' covers, whose address has no domain. Use them once the site has one.
 */
export function sharedImage(media: Media[]) {
  for (const {still} of media) {
    if (still && 'image' in still) return imageUrl(still.image, 1200)
    if (still && 'key' in still) return r2Url(still.key)
  }
}
