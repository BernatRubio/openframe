import {PageFlip} from 'page-flip/dist/js/page-flip.module.js'

const SWIPE_DISTANCE = 30

/**
 * Lets visitors turn a Book's pages by click, mouse drag and swipe, and returns the other ways to turn them.
 * Everything that knows page-flip is here and in turning.css.
 * `onTurn` gets the pages now open, counted from 1. They're the same page when only one shows.
 */
export function turning(
  book: HTMLElement,
  ratio: number,
  onTurn: (first: number, last: number) => void,
) {
  const pages = [...book.querySelectorAll('img')]
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const flip = new PageFlip(book, {
    width: 1000 * ratio,
    height: 1000,
    size: 'stretch',
    // Two pages side by side from 400px, as in Book.astro's CSS.
    minWidth: 200,
    autoSize: false,
    showCover: true,
    flippingTime: still ? 1 : 800,
    // Pages only lift when dragged, not on hover.
    showPageCorners: false,
    maxShadowOpacity: 0.4,
  })

  /** Hidden pages don't load by themselves, and would turn blank. */
  const load = (page: number) => {
    for (const image of pages.slice(Math.max(page - 3, 0), page + 3)) image.loading = 'eager'
  }

  let first = 1
  let last = 1
  flip.on('flip', () => {
    book.classList.remove('turning-closed')
    first = flip.getCurrentPageIndex() + 1
    const isSpread = flip.getOrientation() === 'landscape' && first > 1 && first < pages.length
    last = isSpread ? first + 1 : first
    load(first)
    onTurn(first, last)
  })
  flip.loadFromHTML(pages)
  curlCovers(book, flip, pages.length)

  let hint: 'waiting' | 'playing' | 'over' = still ? 'over' : 'waiting'
  const endHint = () => {
    if (hint === 'playing') {
      flip.getFlipController().stopMove()
      flip.getRender().finishAnimation()
    }
    hint = 'over'
  }

  const next = () => {
    endHint()
    flip.flipNext()
  }
  const previous = () => {
    endHint()
    flip.flipPrev()
  }

  // Before page-flip takes the press. Not for touches, which often only scroll the page.
  book.addEventListener('mousedown', endHint, {capture: true})
  // page-flip turns the wrong way when a swipe is slow, so it never sees touches, only the clicks from taps.
  book.addEventListener('touchstart', (event) => event.stopPropagation(), {
    capture: true,
    passive: true,
  })
  let swipeStart: number | undefined
  book.addEventListener('pointerdown', ({pointerType, isPrimary, clientX}) => {
    swipeStart = pointerType !== 'mouse' && isPrimary ? clientX : undefined
  })
  // The browser cancels the pointer when the finger scrolls the page instead.
  book.addEventListener('pointercancel', () => (swipeStart = undefined))
  book.addEventListener('pointerup', ({clientX}) => {
    const distance = swipeStart === undefined ? 0 : clientX - swipeStart
    if (distance > SWIPE_DISTANCE) previous()
    if (distance < -SWIPE_DISTANCE) next()
  })

  return {
    next,
    previous,
    load,
    goTo(page: number) {
      endHint()
      // Jumping while a page is still turning would land one page off.
      flip.getRender().finishAnimation()
      if (page >= first && page <= last) onTurn(first, last)
      else flip.flip(page - 1)
    },
    /** Lays the pages out again, after their space changes without the window changing. */
    layOut: () => flip.update(),
    /** Lifts the cover's bottom corner and lets it fall, to show that the pages turn. Never after a turn. */
    async playHint() {
      await Promise.all(pages.slice(0, 3).map((image) => image.decode()))
      if (hint !== 'waiting') return
      hint = 'playing'
      let start: number | undefined
      const step = (now: number) => {
        if (hint !== 'playing') return
        start ??= now
        const progress = (now - start) / 1800
        if (progress >= 1) return endHint()
        const lifted = Math.sin(progress * Math.PI) ** 2
        const {left, top, width, height, pageWidth} = flip.getBoundsRect()
        flip.getFlipController().fold({
          x: left + width - 1 - lifted * pageWidth * 0.5,
          y: top + height - 1 - lifted * height * 0.1,
        })
        requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    },
  }
}

/** Makes the covers curl like every other page. page-flip makes them stiff boards. */
function curlCovers(book: HTMLElement, flip: PageFlip, count: number) {
  flip.getPage(0).setDensity('soft')
  flip.getPage(count - 1).setDensity('soft')

  // page-flip then has nothing to put under a cover as it closes, and the page before would show there.
  const nothing = document.createElement('div')
  nothing.className = 'turning-nothing'
  book.querySelector('.stf__block')!.append(nothing)
  const HTMLPage = flip.getPage(0).constructor
  const nothingPage = new HTMLPage(flip.getRender(), nothing, 'soft')
  const collection = flip.getPageCollection()
  const getBottomPage = collection.getBottomPage.bind(collection)
  collection.getBottomPage = (direction) => {
    const bottom = getBottomPage(direction)
    // Beside a cover there's no page, so page-flip gives the cover itself.
    const isClosing =
      flip.getOrientation() === 'landscape' && bottom === collection.getFlippingPage(direction)
    book.classList.toggle('turning-closed', isClosing)
    return isClosing ? nothingPage : bottom
  }
}
