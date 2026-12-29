# openframe

The portfolio website of a Designer. Every text, image, video and PDF on the site is edited by the Designer in a Studio. Only the Developer changes code, layout and styling.

## How it fits together

```mermaid
flowchart LR
  Designer -->|edits| Studio["Studio (Sanity)"]
  Studio -->|content| Sanity[(Sanity dataset)]
  Studio -->|video files| Worker["Worker (Cloudflare)"]
  Worker -->|upload URL| R2[(R2 bucket)]
  Worker -->|starts| Action["Video Action (GitHub)"]
  Action -->|Renditions, Poster| R2
  Action -->|status| Sanity
  Sanity --> Site["Site (Astro)"]
  R2 --> Site
```

- **Content** lives in Sanity. The Designer edits it in the Studio at `openframe.sanity.studio`. Images and PDFs are stored in Sanity too.
- **Videos** are too heavy for Sanity. They are uploaded straight to a Cloudflare R2 bucket, and a GitHub Action converts them into web-ready versions.
- **The site** is a static Astro build. It isn't launched yet: a preview is at [openframe.oopenframee.workers.dev](https://openframe.oopenframee.workers.dev), [deployed by hand](docs/operations.md#site). The build turns each Book's PDF into page images ([ADR-0009](docs/adr/0009-book-pages-rendered-at-build.md)), which visitors flip through.

The words used across the code and docs (Project, Visual Media, Master, Rendition…) are defined in [`GLOSSARY.md`](GLOSSARY.md). The reasons behind the main choices are in [`docs/adr/`](docs/adr).

## Repository

| Folder | What it is |
| --- | --- |
| [`studio/`](studio) | The Studio: the content schema and the editing interface |
| [`site/`](site) | The public site |
| [`video/`](video) | The rules every part of the video pipeline shares: statuses, limits, storage keys, messages |
| [`worker/`](worker) | The Cloudflare Worker that lets the Studio upload videos to R2 |
| [`action/`](action) | The GitHub Action that turns an uploaded video into Renditions and a Poster |
| [`docs/`](docs) | Decisions, research, and the setup and operations guides |

## Working on it

You need [Bun](https://bun.com) 1.5 and Node 24, which the Astro, Sanity and Cloudflare commands run on ([ADR-0008](docs/adr/0008-bun-toolchain.md)). The video tests also need ffmpeg, and the Book's page-turning tests need Chrome, Chromium or Brave; without them they're skipped (CI always runs them).

```sh
bun install
cp studio/.env.example studio/.env   # fill in the Sanity project ID
bun run studio                       # the Studio at http://localhost:3333
cp site/.env.example site/.env       # the same project ID and video address
bun run site                         # the site at http://localhost:4321
bun run test                         # every package's tests
bun run format                       # format the code
bun run check                        # formatting, lint, types, tests and schema
```

Setting up the Sanity project, Cloudflare and the credentials for the first time is described in [`docs/setup.md`](docs/setup.md). Deploying, and what to do when a video fails, are in [`docs/operations.md`](docs/operations.md).

## What the Designer can upload

- **Images**, at full resolution. The site asks Sanity for resized versions.
- **PDFs** for a Project's Book, at any size, because visitors only load images of the pages. Crop marks are cut off if the PDF declares its trim box, and double-page spreads are split in two if the cover is a single page.
- **Videos**, as the exported file (ProRes or H.264, `.mov` or `.mp4`), up to 5.3 GB. They are ready to watch a few minutes after uploading. The original isn't kept, so the Designer should keep their own copy.
