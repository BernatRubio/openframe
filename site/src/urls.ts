import {createImageUrlBuilder} from '@sanity/image-url'
import {SANITY_DATASET, SANITY_PROJECT_ID, VIDEO_BASE_URL} from 'astro:env/server'
import {croppedSize, type SiteImage} from './media.ts'

const builder = createImageUrlBuilder({projectId: SANITY_PROJECT_ID, dataset: SANITY_DATASET})

const WIDTHS = [400, 800, 1200, 1600, 2400]

/** A resized version, with the Designer's crop, in the best format the browser takes. */
export const imageUrl = (image: SiteImage, width: number) =>
  builder.image(image).width(width).fit('max').auto('format').url()

/** Every width worth offering, never larger than the original. */
export function srcset(image: SiteImage) {
  const original = croppedSize(image)?.width ?? Infinity
  const widths = WIDTHS.filter((width) => width < original)
  if (original < WIDTHS.at(-1)!) widths.push(original)
  return widths.map((width) => `${imageUrl(image, width)} ${width}w`).join(', ')
}

/** The public address of a Rendition or a Poster (ADR-0003). */
export const r2Url = (key: string) => `${VIDEO_BASE_URL.replace(/\/+$/, '')}/${key}`
