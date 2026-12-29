---
status: accepted
---

# The site is a text menu around shuffled media, in plain CSS

The site follows the layout of [noahpdillon.com](https://noahpdillon.com/): a small text menu, media in the middle, nothing else. It has one type size and no accent colour, so the media is the only large or colourful thing on a page. It's written in plain CSS with no UI framework, because there's little to style.

- **The Homepage replaces the Gallery.** Both would have been a page of media from all Projects. The "Show in Gallery" toggle became "Show in Discipline section" (`showInDiscipline`).
- **Media can be limited to some of its Project's Disciplines** (`onlyInDisciplines`), because a Project can span several while a photo belongs to one. Empty means all of them, including any added later. The rule is in `studio/schemaTypes/placement.ts`, shared by the Studio and the site.
- **New media shows on the Homepage and in Discipline sections by default.** The Designer turns off what shouldn't.
- **The Designer chooses which Disciplines are in the menu** (`showInMenu`). Bio, the CV's page, is always last. Every Discipline has a page, in the menu or not.
- **Media on the Homepage and in Discipline sections is in a random order**, and opens its Project. A small inline script shuffles it on every visit, because a static build would only change the order when the Designer publishes. Without JavaScript the Studio's order shows.
- **Homepage media sits in three columns of the same width**, two on phones, and only heights vary. We tried giving every item the same area instead, but the uneven widths looked broken.

## Consequences

- The Designer can't control the order of media on those pages, only what appears. Inside a Project its Book is always first, and the rest keeps the Studio's order.
- The site's queries are typed by the Studio's typegen, so `bun run check` fails when a query and the schema disagree.
- The `site` package uses TypeScript 6, because `astro check` doesn't support 7 yet.
