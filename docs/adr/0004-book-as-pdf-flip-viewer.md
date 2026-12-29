---
status: superseded by ADR-0009
---

# A Book is a PDF rendered client-side as a page-flip viewer

The Designer already produces publications as PDFs, so a Book is a single PDF uploaded as a Sanity file asset rather than a set of page images. The frontend shows it in an Astro island: pdf.js renders the pages to canvas and a page-flip library animates the turning.

## Consequences

- Large PDFs cost visitor bandwidth and client-side rendering time, and pages appear only after the JavaScript loads. If that becomes a problem, pre-rasterize the pages to images with the same GitHub Action used for video (ADR-0003) and flip images instead.
