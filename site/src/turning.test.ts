// Turns a small Book in a real browser, because page-flip needs a layout. Skipped where there's none; CI has Chrome.
import {readFile} from 'node:fs/promises'
import {setDefaultTimeout} from 'bun:test'
import {chromium, type Browser, type Page} from 'playwright-core'
import {afterAll, beforeAll, describe, expect, it} from 'vitest'

// Real turns take seconds, and more when CI encodes videos at the same time.
setDefaultTimeout(20_000)

const executablePath = ['google-chrome', 'chromium', 'brave-browser']
  .map((name) => Bun.which(name))
  .find((path) => path !== null)

const COLOURS = ['red', 'lime', 'blue', 'yellow', 'cyan', 'magenta']

describe.skipIf(!executablePath)('turning a Book', () => {
  let browser: Browser
  let html: string

  beforeAll(async () => {
    browser = await chromium.launch({executablePath: executablePath!})
    const built = await Bun.build({
      entrypoints: [new URL('turning.ts', import.meta.url).pathname],
      format: 'esm',
    })
    const module = Buffer.from(await built.outputs[0]!.text()).toString('base64')
    const images = COLOURS.map((colour) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="${colour}"/></svg>`
      return `<img src="data:image/svg+xml,${encodeURIComponent(svg)}">`
    })
    html = `<!doctype html>
      <style>
        :root { --page: white }
        body { margin: 0 }
        ${await readFile(new URL('turning.css', import.meta.url), 'utf8')}
      </style>
      <div id="book">${images.join('')}</div>
      <script type="module">
        import {turning} from 'data:text/javascript;base64,${module}'
        window.book = turning(document.querySelector('#book'), 2 / 3, (first, last) => {
          window.open = first + '-' + last
        })
      </script>`
  })
  afterAll(() => browser?.close())

  /** Two pages of 200 by 300 side by side, or one on a phone. */
  async function openBook({phone = false} = {}) {
    const width = phone ? 200 : 400
    const page = await browser.newPage({viewport: {width, height: 300}, hasTouch: phone})
    await page.setContent(
      html.replace('</style>', `#book { width: ${width}px; height: 300px }</style>`),
    )
    await page.waitForFunction('window.open')
    return page
  }
  const call = (page: Page, code: string) => page.evaluate(`void book.${code}`)
  const pagesOpen = (page: Page) => page.evaluate('window.open')
  /** Longer than a turn takes. */
  const settle = (page: Page) => page.waitForTimeout(1000)

  it('turns to the next, the previous and any page, also while another is turning', async () => {
    const page = await openBook()
    expect(await pagesOpen(page)).toBe('1-1')
    await call(page, 'next()')
    await settle(page)
    expect(await pagesOpen(page)).toBe('2-3')
    await call(page, 'next()')
    await page.waitForTimeout(100)
    await call(page, 'goTo(6)')
    await settle(page)
    expect(await pagesOpen(page)).toBe('6-6')
    await call(page, 'previous()')
    await settle(page)
    expect(await pagesOpen(page)).toBe('4-5')
  })

  it('shows nothing beside a cover while it closes', async () => {
    const page = await openBook()
    await call(page, 'next()')
    await settle(page)
    await call(page, 'previous()')
    await page.waitForTimeout(150)
    // The far left, which the cover has already left: not the page before, nor a shadow.
    const colour = await page.evaluate(() => {
      const element = document.elementFromPoint(5, 150)!
      return [element.className, getComputedStyle(element).backgroundColor]
    })
    expect(colour).toEqual([expect.stringContaining('turning-nothing'), 'rgb(255, 255, 255)'])
  })

  it('follows a slow swipe', async () => {
    const page = await openBook({phone: true})
    const touch = await page.context().newCDPSession(page)
    const swipe = async (from: number, to: number) => {
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
        touch.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: x === undefined ? [] : [{x, y: 150}],
        })
      await send('touchStart', from)
      for (let i = 1; i <= 5; i++) {
        await page.waitForTimeout(80)
        await send('touchMove', from + ((to - from) * i) / 5)
      }
      await send('touchEnd')
      await settle(page)
    }
    await swipe(180, 40)
    expect(await pagesOpen(page)).toBe('2-2')
    await swipe(40, 180)
    expect(await pagesOpen(page)).toBe('1-1')
  })
})
