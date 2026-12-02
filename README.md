# openframe

A portfolio website whose text and media are fully controlled by the Designer, while only the Developer changes code. Terms are defined in [`GLOSSARY.md`](GLOSSARY.md). Decisions are in [`docs/adr/`](docs/adr).

| Folder    | What                                                                       |
| --------- | -------------------------------------------------------------------------- |
| `studio/` | The Studio (Sanity), where the Designer edits all content. See ADR-0001 and ADR-0006. |

## Setting up the Sanity project

The Sanity project belongs to the Designer's account. The Developer is invited to it.

**Designer** (in the browser, no command line):

1. Sign up or log in at [sanity.io/manage](https://www.sanity.io/manage).
2. Create a new project called `openframe`, on the Free plan, with a dataset named `production` set to **public**. The site reads published content without a token.
3. In the project's **Members**, invite the Developer as **Administrator**.
4. Send the Developer the **Project ID** shown on the project's overview page.

**Developer**:

```sh
pnpm install
cp studio/.env.example studio/.env   # then fill in SANITY_STUDIO_PROJECT_ID
pnpm studio                          # http://localhost:3333
pnpm --filter studio deploy          # publishes the Studio to https://openframe.sanity.studio
```

Then the Designer works at `https://openframe.sanity.studio` (or whichever hostname `sanity deploy` ends up with).

## Checks

```sh
pnpm check   # typecheck, tests, schema validation, formatting
```

## What the Designer can upload today

- **Images** for Visual Media, the Slideshow, the Manifesto and the CV portrait. Upload full-resolution originals: the site requests resized versions from Sanity.
- **PDFs** for a Project's Book. Export them for screen, because visitors download the whole file.
- **Videos: not yet.** A video can be added to a Project and captioned, but its file can only be uploaded once the Cloudflare part of the pipeline is built. See ADR-0003 and [`docs/research/cloudflare-video-pipeline.md`](docs/research/cloudflare-video-pipeline.md).
