---
status: accepted
---

# Sanity as the CMS; the Designer controls content, not layout

The Designer must be able to change every piece of text and media on the site without touching code. We use Sanity as a headless CMS, with the Studio as the Designer's only editing surface. The Designer edits and orders content. The Developer owns layout and styling in code. The schema fixes the structure of a Project (following `docs/entity-graph.drawio`); there is no page builder.

## Considered Options

- **Block-based page building** (the Designer assembles Project pages from blocks in any order): rejected for now. It makes every page a layout problem, and the entity graph already defines a fixed Project structure.
- **Visual page builder** (the Designer also controls layout and styling): rejected. It contradicts the rule that only the Developer changes how the site looks.

## Consequences

- Images go through Sanity's image pipeline. The Designer uploads full-resolution originals, and the frontend requests sized `auto=format` (AVIF/WebP) URLs, using the hotspot/crop and LQIP placeholder stored in Sanity. There is no custom image processing.
- Videos are the exception and do not live in Sanity (see ADR-0003).
- Free plan quotas (checked 2026-12-01): 100 GB bandwidth/month, 100 GB asset storage, 10k documents, 20 seats.
