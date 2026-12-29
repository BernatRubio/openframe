import type {APIRoute} from 'astro'
import {imagesOf, readImage} from '../../book.ts'
import {getProjects} from '../../sanity.ts'

/** Every Book's page images, at the addresses their `src` gives (ADR-0009). */
export async function getStaticPaths() {
  // Two Projects can hold the same PDF.
  const images = new Set(
    (await getProjects()).flatMap(({book}) => (book?.rendered ? imagesOf(book.rendered) : [])),
  )
  return [...images].map((image) => ({params: {image}}))
}

export const GET: APIRoute = async ({params}) =>
  new Response(new Uint8Array(await readImage(params.image!)), {
    headers: {'Content-Type': 'image/webp'},
  })
