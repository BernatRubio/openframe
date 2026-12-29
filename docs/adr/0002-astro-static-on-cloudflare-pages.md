---
status: accepted
---

# Static Astro site on Cloudflare Workers, Studio hosted by Sanity

The site is built by Astro as a static site from GROQ queries and deployed as the static files of a Cloudflare Worker with no code. Until launch, the Developer deploys it by hand to a `workers.dev` address. After that, publishing in the Studio fires a Sanity webhook that calls a Workers Builds deploy hook to rebuild the site. The Studio is deployed separately with `sanity deploy` to `*.sanity.studio`. A portfolio is read-heavy and changes rarely, so a static build gives the fastest pages with almost no JavaScript and nothing to run. The site is English only, with no i18n.

## Considered Options

- **Next.js with the Studio embedded at `/studio`**: has Sanity's best live-preview tooling (Presentation/Visual Editing), but is heavier and needs a server runtime for content that is effectively static.
- **Cloudflare Pages**: the original choice. Workers serve static files just as well, and the project already deploys one with the same tool.

## Consequences

- The Designer sees a change on the live site only after a rebuild (about a minute), or until launch, after the next deploy by hand. There is no live preview. If that becomes painful, add an Astro preview deployment that reads drafts, rather than switching frameworks.
