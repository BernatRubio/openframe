---
status: accepted
---

# The site is a text menu around shuffled media, in plain CSS

The site is a small text menu, media in the middle, and nothing else. It has one typeface and one type size, so the media is the only large thing on a page. It's written in plain CSS with no UI framework, because there's little to style.

- **The menu is one list at the top left, and the Discipline you're in lists its Projects**, in the Studio's order, so a Project can be found by name and not only by its photos. We tried a menu split between the window's corners, but it was hard to navigate.
- **The colours are the Designer's**: `#1e1b19` on `#ede4dc`, with `#9e2a1e` as the only accent. The page is the light one because the red can't be read on the black (2.3:1).
- **Bold and red mark only where you are**: the current menu item and the open Project's title. Links also turn red under the pointer. Headings are set apart by position and space.
- **The typeface is Special Gothic.** It has no italic, so browsers slant the regular letters.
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
