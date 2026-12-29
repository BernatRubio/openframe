---
status: accepted
---

# A Book's pages are rendered to images when the site builds

Supersedes ADR-0004, which had each visitor's browser draw the PDF with pdf.js. The first real Books showed the cost: six PDFs of 141 MB in total, one of them 72 MB. A Book is still one PDF in Sanity, but the site's build turns its pages into WebP images 1600 pixels tall (`site/src/book.ts`), and the browser only flips images. That also gives Books a cover and their real proportions everywhere on the site.

- **PDFium renders the pages** (`@hyzyla/pdfium`). It's WebAssembly, so Cloudflare needs nothing installed.
- **Pages are cut to the PDF's trim box**, because a PDF exported for print has crop marks around every page.
- **Double-page spreads are split in two** when the cover is a single page, so that they open across the fold.
- **page-flip animates the turning** (StPageFlip). It has had no release since 2021, but it has no dependencies and is the most used. `@openpageflip/core` is a modern rewrite, too new to rely on yet. Only `site/src/turning.ts` uses it, so it can be replaced there. That module also reaches into page-flip's internals, to make covers curl like other pages and slow swipes turn the right way, so check both when updating it.

## Consequences

- The first build with a new PDF takes seconds longer per Book. Rendered pages are kept in Astro's cache folder, under a version to raise when the rendering changes; if the host doesn't keep it, every build renders every Book.
- A PDF that can't be downloaded fails the build, which leaves the live site as it was. One that can't be read, even just one page of it, is left out, with a warning in the build log.
- Small print is only as sharp as a 1600 pixel page. If zoom is ever added, it needs larger images.
