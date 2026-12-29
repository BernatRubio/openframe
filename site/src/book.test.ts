import {mkdtemp, readFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {afterEach, beforeEach, expect, it} from 'vitest'
import {renderPdf} from './book.ts'

let folder: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'book-'))
})
afterEach(() => rm(folder, {recursive: true}))

/** A PDF whose pages have these boxes, painted by these drawing commands. */
function pdfOf(...pages: {boxes: string; draw: string}[]) {
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ')}]>>`,
    ...pages.flatMap(({boxes, draw}, i) => [
      `<</Type/Page/Parent 2 0 R${boxes}/Contents ${4 + i * 2} 0 R>>`,
      `<</Length ${draw.length}>>stream\n${draw}\nendstream`,
    ]),
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  const count = objects.length + 1
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n${table}trailer<</Size ${count}/Root 1 0 R>>\nstartxref\n${pdf.length}\n%%EOF`
  return new TextEncoder().encode(pdf)
}

/** The colours at the page image's top left and bottom right corners. */
async function corners(page: number) {
  const {data, info} = await sharp(join(folder, `${page}.webp`))
    .raw()
    .toBuffer({resolveWithObject: true})
  const colour = (x: number, y: number) => {
    const [red = 0, green = 0, blue = 0] = data.subarray((y * info.width + x) * info.channels)
    return red > 200 && green > 200 ? 'white' : red > 200 ? 'red' : blue > 200 ? 'blue' : 'other'
  }
  return [colour(4, 4), colour(info.width - 5, info.height - 5)]
}

it('cuts pages to their trim box and splits double-page spreads', async () => {
  const pdf = pdfOf(
    // Visible from (10, 10), with uneven white margins around the red page.
    {
      boxes: '/MediaBox[0 0 200 200]/CropBox[10 10 150 190]/TrimBox[20 30 120 180]',
      draw: '1 0 0 rg 20 30 100 150 re f',
    },
    {
      boxes: '/MediaBox[0 0 200 150]',
      draw: '1 0 0 rg 0 0 100 150 re f 0 0 1 rg 100 0 100 150 re f',
    },
  )
  expect(await renderPdf(pdf, folder)).toBe(true)
  const {ratio, alts} = JSON.parse(await readFile(join(folder, 'book.json'), 'utf8'))
  expect(ratio).toBeCloseTo(100 / 150, 2)
  expect(alts).toEqual(['Page 1', 'Page 2', 'Page 3'])
  expect(await corners(1)).toEqual(['red', 'red'])
  expect(await corners(2)).toEqual(['red', 'red'])
  expect(await corners(3)).toEqual(['blue', 'blue'])
})

it('reports a file that isn’t a readable PDF', async () => {
  expect(await renderPdf(new TextEncoder().encode('not a PDF'), folder)).toBe(false)
})

it('reports a PDF with a page that can’t be read', async () => {
  const pdf = new TextDecoder().decode(pdfOf({boxes: '/MediaBox[0 0 100 150]', draw: ''}))
  // A second page that isn't in the file. PDFium repairs the offsets.
  const broken = pdf.replace('/Count 1/Kids[3 0 R]>>', '/Count 2/Kids[3 0 R 9 0 R]>>')
  expect(await renderPdf(new TextEncoder().encode(broken), folder)).toBe(false)
})
