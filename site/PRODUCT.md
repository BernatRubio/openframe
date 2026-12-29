# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: studios and employers.** Creative directors, studio leads and recruiters judging the Designer for a job or a collaboration. When needs conflict, they come first.
- **The Designer** edits every text, image, video and PDF in the Studio, and never touches code or layout.

## Product Purpose

openframe is the Designer's portfolio. It presents their Projects across several Disciplines, and their CV.

A visit succeeds when the visitor explores the work and leaves with a strong memory of it. Getting in touch is secondary: Contact must be easy to find on the Bio page, but nothing pushes the visitor towards it.

## Positioning

One practice, many fields. The same person and sensibility run through fashion, editorial design, graphic design, photography and music, and the crossover is the point. No Discipline is presented as the main one with the others in support.

## Operating Context

- Content is edited in Sanity. The site is static and has no live preview (ADR-0002). Until launch it's a preview deployed by hand, so published changes appear after the Developer's next deploy. Later, publishing will trigger the rebuild.
- The Designer decides what appears: which media show on the Homepage and in Discipline sections, and which Disciplines are in the Menu. They don't control the order of shuffled media or any layout.

## Capabilities and Constraints

- **Pages:** the Homepage, one Discipline section per Discipline, one page per Project, and Bio, which shows the CV.
- **Media:** images, videos, Slideshows and Books, which visitors flip through page by page.
- **Structure to keep:** one text Menu at the top left, where the current Discipline lists its Projects, and media in random order on the Homepage and in Discipline sections (ADR-0007).
- **Content varies.** Designs must work with any number of Projects, any image proportions, and missing optional content.
- **Technical:** static Astro, plain CSS with no UI framework, and very little JavaScript. Without JavaScript, media still shows, in the Studio's order.
- **Language:** English only.
- **Terminology:** use the words defined in [`GLOSSARY.md`](../GLOSSARY.md).

## Brand Commitments

- **Name:** openframe, final.
- **Colours:** the Designer's palette, `#1e1b19` on `#ede4dc`, with `#9e2a1e` as the only accent.
- **Typeface:** Special Gothic, the only one.
- **One type size everywhere.** Hierarchy comes from position and space. Bold and red mark only where the visitor is, and links turn red under the pointer. The media is the only large thing on a page.

## Evidence on Hand

- Real Projects, media, Books and the CV are in the Sanity dataset, and the site builds from them.
- The repo has no testimonials, press, awards, client lists or visitor figures. Don't invent any.

## Product Principles

1. **The work is the loudest thing on the page.** Everything else recedes.
2. **Show the crossover.** Let work from different Disciplines meet, without ranking the fields.
3. **Exploring should be rewarding, and finding should be easy.** Shuffled media invites wandering, while the Menu finds a Project by name.
4. **Content is the Designer's, layout is the Developer's.** A design never depends on particular content, or on the Designer making layout decisions.

## Accessibility & Inclusion

No formal standard has been chosen. The site already has a skip link, visible keyboard focus, keyboard control of Slideshows and Books, larger touch targets and reduced-motion support in Slideshows and Books. Keep these. Red is never used on the dark ink colour, where it can't be read (2.3:1).
