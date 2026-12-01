---
status: accepted
---

# Static Astro site on Cloudflare Pages, Studio hosted by Sanity

The site is built by Astro as a static site from GROQ queries and deployed to Cloudflare Pages. Publishing in the Studio fires a Sanity webhook that calls a Cloudflare Pages deploy hook to rebuild the site. The Studio is deployed separately with `sanity deploy` to `*.sanity.studio`. A portfolio is read-heavy and changes rarely, so a static build gives the fastest pages with almost no JavaScript and nothing to run. The site is English only, with no i18n.

## Considered Options

- **Next.js with the Studio embedded at `/studio`**: has Sanity's best live-preview tooling (Presentation/Visual Editing), but is heavier and needs a server runtime for content that is effectively static.

## Consequences

- The Designer sees a change on the live site only after a rebuild (about a minute). There is no live preview. If that becomes painful, add an Astro preview deployment that reads drafts, rather than switching frameworks.
