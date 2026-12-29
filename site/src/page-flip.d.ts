/** The part of page-flip that turning.ts uses. The package has no types of its own. */
declare module 'page-flip/dist/js/page-flip.module.js' {
  type Render = {finishAnimation(): void}
  type Page = {
    constructor: new (render: Render, element: HTMLElement, density: 'soft' | 'hard') => Page
    setDensity(density: 'soft' | 'hard'): void
  }
  type Direction = 0 | 1

  export class PageFlip {
    constructor(
      element: HTMLElement,
      settings: {
        width: number
        height: number
        size: 'stretch'
        minWidth: number
        autoSize: boolean
        showCover: boolean
        flippingTime: number
        showPageCorners: boolean
        maxShadowOpacity: number
      },
    )
    loadFromHTML(pages: Iterable<HTMLElement>): void
    /** Called with every change of page, and when the Book is laid out again. */
    on(event: 'flip', callback: () => void): this
    flipNext(): void
    flipPrev(): void
    /** Turns to a page, counted from 0. */
    flip(page: number): void
    update(): void
    getCurrentPageIndex(): number
    getOrientation(): 'portrait' | 'landscape'
    getRender(): Render
    /** Always two pages wide, even when only the right one shows. */
    getBoundsRect(): {left: number; top: number; width: number; height: number; pageWidth: number}
    getFlipController(): {
      /** Holds the page as if its corner were dragged to this point. */
      fold(point: {x: number; y: number}): void
      /** Lets go of it. */
      stopMove(): void
    }
    getPage(page: number): Page
    getPageCollection(): {
      getFlippingPage(direction: Direction): Page
      /** The page that a turn reveals. */
      getBottomPage(direction: Direction): Page
    }
  }
}
