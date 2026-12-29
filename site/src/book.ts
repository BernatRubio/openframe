import {existsSync} from 'node:fs'
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {PDFiumLibrary, type PDFiumDocument, type PDFiumPage} from '@hyzyla/pdfium'
import sharp from 'sharp'
import type {RenderedBook} from './media.ts'

/** In pixels, for every page. */
const PAGE_HEIGHT = 1600

/** In pixels, for lists of media, where covers are small. */
const SMALL_COVER_WIDTH = 600

// Astro's cache folder, which hosts keep between builds. Astro always runs in `site`.
// Raise the version when Books should be rendered differently, or the ones already rendered stay as they are.
const CACHE = resolve('node_modules/.astro/books/v1')

/** Where the images' addresses start. The rest is their place in the cache. */
const ADDRESS = '/books/'

/** Every image of a Book, for the endpoint that serves them. */
export const imagesOf = ({cover, pages}: RenderedBook) =>
  [cover.src, ...pages.map(({src}) => src)].map((src) => src.slice(ADDRESS.length))

export const readImage = (image: string) => readFile(join(CACHE, image))

const rendering = new Map<string, Promise<RenderedBook | null>>()

/** The Book's pages as images (ADR-0009), or null if the PDF can't be read. Each PDF is rendered once. */
export function renderBook(pdf: {_id: string; url: string | null}) {
  const book = rendering.get(pdf._id) ?? cachedBook(pdf)
  rendering.set(pdf._id, book)
  return book
}

async function cachedBook({_id: id, url}: {_id: string; url: string | null}) {
  if (!url) return null
  // An asset's ID is a hash of its content, so a rendered Book never goes stale.
  const folder = join(CACHE, id)
  if (!existsSync(folder)) {
    // Not caught: a failed build leaves the live site as it is, instead of publishing it without the Book.
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Couldn't download ${url}: ${response.status}`)
    // Renamed once complete, so an interrupted build can't leave half a Book.
    const unfinished = `${folder}.${process.pid}`
    await rm(unfinished, {recursive: true, force: true})
    await mkdir(unfinished, {recursive: true})
    if (!(await renderPdf(new Uint8Array(await response.arrayBuffer()), unfinished))) {
      await rm(unfinished, {recursive: true})
      console.warn(`Left out a Book, because its PDF can't be read: ${url}`)
      return null
    }
    await rename(unfinished, folder).catch(async (error: unknown) => {
      // `astro dev` and a build can render the same Book at once: the first to finish wins.
      if (!existsSync(folder)) throw error
      await rm(unfinished, {recursive: true})
    })
  }
  const {ratio, alts} = JSON.parse(await readFile(join(folder, 'book.json'), 'utf8')) as {
    ratio: number
    alts: string[]
  }
  const address = (name: string | number) => `${ADDRESS}${id}/${name}.webp`
  const small = address('cover')
  return {
    ratio,
    cover: {
      src: small,
      srcset: `${small} ${SMALL_COVER_WIDTH}w, ${address(1)} ${Math.round(PAGE_HEIGHT * ratio)}w`,
    },
    pages: alts.map((alt, i) => ({src: address(i + 1), alt})),
  }
}

/**
 * Writes every page to the folder as 1.webp, 2.webp…, a small cover.webp and book.json. Returns false if the PDF,
 * or any page of it, can't be read.
 */
export async function renderPdf(pdf: Uint8Array, folder: string) {
  const library = await PDFiumLibrary.init()
  try {
    const document = await library.loadDocument(pdf).catch(() => null)
    if (!document) return false
    const alts: string[] = []
    let ratio = 0
    for (let i = 0; i < document.getPageCount(); i++) {
      const page = await readPage(document, i).catch(() => null)
      if (!page) return false
      const {data, size, text} = page
      const {left, top, width, height} = page.trim
      const area = {
        left: Math.round(left * size.width),
        top: Math.round(top * size.height),
        width: Math.floor(width * size.width),
        height: Math.floor(height * size.height),
      }
      ratio ||= area.width / area.height
      // Some PDFs have single covers and double-page spreads inside: those are two pages of the Book.
      // shortcut: a PDF whose cover is a spread too isn't split, until the Designer uploads one.
      const count = area.width / area.height >= ratio * 1.5 ? 2 : 1
      const pageWidth = Math.floor(area.width / count)
      for (let half = 0; half < count; half++) {
        alts.push((half === 0 && text) || `Page ${alts.length + 1}`)
        await sharp(data, {raw: {width: size.width, height: size.height, channels: 4}})
          .extract({...area, left: area.left + half * pageWidth, width: pageWidth})
          .removeAlpha()
          .webp({quality: 80})
          .toFile(join(folder, `${alts.length}.webp`))
      }
    }
    document.destroy()
    await sharp(join(folder, '1.webp'))
      .resize({width: SMALL_COVER_WIDTH})
      .webp({quality: 80})
      .toFile(join(folder, 'cover.webp'))
    await writeFile(join(folder, 'book.json'), JSON.stringify({ratio, alts}))
    return true
  } finally {
    library.destroy()
  }
}

async function readPage(document: PDFiumDocument, index: number) {
  const page = document.getPage(index)
  const trim = trimOf(page)
  const {data, width, height} = await page.render({
    scale: PAGE_HEIGHT / (trim.height * page.getOriginalSize().originalHeight),
    render: 'bitmap',
  })
  const text = page.getText().replace(/\s+/g, ' ').trim()
  page.close()
  return {data, size: {width, height}, trim, text}
}

type Pdfium = {
  wasmExports: {malloc(size: number): number; free(pointer: number): void}
  HEAPU8: Uint8Array
  _FPDFPage_GetRotation(page: number): number
  _FPDF_GetPageBoundingBox(page: number, rect: number): number
  _FPDFPage_GetTrimBox(page: number, l: number, b: number, r: number, t: number): number
}

/** The part of the page left once a print PDF's crop marks are cut off, as fractions of the page. */
function trimOf(page: PDFiumPage) {
  const whole = {left: 0, top: 0, width: 1, height: 1}
  // The library doesn't offer the trim box, but the PDFium inside it does.
  const {module: pdfium, pageIdx} = page as unknown as {module: Pdfium; pageIdx: number}
  // shortcut: rotated pages keep their crop marks, until the Designer uploads one with them.
  if (pdfium._FPDFPage_GetRotation(pageIdx) !== 0) return whole
  const pointer = pdfium.wasmExports.malloc(32)
  try {
    const at = (i: number) => pointer + i * 4
    if (
      !pdfium._FPDF_GetPageBoundingBox(pageIdx, at(0)) ||
      !pdfium._FPDFPage_GetTrimBox(pageIdx, at(4), at(5), at(6), at(7))
    ) {
      return whole
    }
    const view = new DataView(pdfium.HEAPU8.buffer)
    const read = (i: number) => view.getFloat32(at(i), true)
    // PDFs measure from the bottom left.
    const box = {left: read(0), top: read(1), right: read(2), bottom: read(3)}
    const left = Math.max(read(4), box.left)
    const bottom = Math.max(read(5), box.bottom)
    const right = Math.min(read(6), box.right)
    const top = Math.min(read(7), box.top)
    if (right <= left || top <= bottom) return whole
    const width = box.right - box.left
    const height = box.top - box.bottom
    return {
      left: (left - box.left) / width,
      top: (box.top - top) / height,
      width: (right - left) / width,
      height: (top - bottom) / height,
    }
  } finally {
    pdfium.wasmExports.free(pointer)
  }
}
