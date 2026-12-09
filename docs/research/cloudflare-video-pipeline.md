# Cloudflare for the video pipeline: evaluation

Checked 2026-12-02 against Cloudflare's and GitHub's docs, before building any part of ADR-0003.
The question: does ADR-0003's design still hold, and what's needed before the Designer can upload videos?

## Verdict

**ADR-0003 holds as written.** The Designer has confirmed that no Master will be larger than 5 GB, which is under R2's 5 GiB limit for a single PUT. So step 1's single presigned PUT is enough.
Cloudflare Media Transformations **can't replace the ffmpeg step**. Nothing can start until **R2 is enabled** on the Cloudflare account, which needs a payment method.

## Findings

### Media Transformations: doesn't fit as the transcoder

ADR-0003 asked for this to be checked before building the Action. It fails on two counts:

- **Input is capped at 100 MB and 10 minutes.** A one-minute ProRes Master is often well over 1 GB.
- **Input must be an MP4 with H.264 video** (AAC/MP3 audio). "Other formats may work but are untested." ProRes `.mov` files aren't listed.

It could still make Posters or smaller sizes *from a Rendition* the Action has already made (output up to 2000 px a side, cached at the edge, 5,000 free operations a month, $0.50 per 1,000 after that; each second of video output counts as one operation). But the Action already makes those with ffmpeg in the same run, so this adds a second system for no gain. **Keep ffmpeg in GitHub Actions.**

### R2 uploads: a single presigned PUT is enough

- A single `PUT` can be at most **5 GiB** (5.37 GB). Masters will be under 5 GB, so this fits with no multipart upload.
- Presigned URLs work for `PUT`, can require a `Content-Type`, and last at most 7 days. Uploads from a browser need a **CORS rule on the bucket** allowing `PUT` from the Studio's origin (`https://<host>.sanity.studio`, plus `http://localhost:3333` for local development).
- A presigned URL **can't enforce a size limit**. The Studio input should refuse files over 5 GiB before it starts, so an oversized export fails with a clear message instead of an R2 error partway through.
- For scale: ProRes 422 HQ is about 1.3 GB per minute at 1080p, so the Designer's roughly one-minute videos fit easily. If a longer or 4K Master ever goes over the limit, the fix is a lighter export (e.g. ProRes 422 LT). Moving to multipart would also work, but it's more code, and presigning multipart parts isn't documented for R2.

### GitHub Actions: fits

- The repo is **public**, so Actions minutes are free.
- A standard `ubuntu-latest` runner has 4 vCPUs, 16 GB of RAM and **14 GB of SSD**. That's enough for a 5 GB Master plus its Renditions. ffmpeg decodes ProRes natively.
- Because the repo is public, **workflow logs are public**. The Action must never print R2 keys, presigned URLs or the Sanity token. Store them as Actions secrets, which GitHub masks in logs.

### Things the pipeline will need to handle (for when it's built)

- **Drafts.** The Designer uploads while editing a draft, so the Action has to patch `drafts.<id>` if it exists, and the published document if the video is already published, or the status will look stuck.
- **Credentials.** The Worker needs R2 S3 keys (to sign URLs) and a GitHub token allowed to send `repository_dispatch` (fine-grained, Contents: write, on this repo only). The Action needs R2 S3 keys and a Sanity token that can write. Check that the Sanity Free plan offers a write-capable (Editor) API token, because Free only has the Administrator and Viewer roles for *people*.

## What's needed before the Designer can upload videos

R2 lives on the **Designer's Cloudflare account**, the same owner as the Sanity project (decided 2026-12-02).

| # | Step | Who | Status |
|---|------|-----|--------|
| 1 | Create a Cloudflare account, enable R2 in the dashboard (adds a payment method), and invite the Developer as a member with R2 and Workers access | Designer | Done 2026-12-03 |
| 2 | Create the bucket and add the CORS rule, public access and the `masters/` lifecycle rule (see `docs/setup.md`) | Developer | Bucket done 2026-12-03, rules not yet |
| 3 | Build the Worker, the Action and the upload part of `studio/components/VideoInput.tsx` (including the 5 GiB check) | Developer | Built 2026-12-09 (`worker/`, `action/`) |
| 4 | Deploy the Worker, set the Action's variables and secrets, fill in the Studio's video settings and redeploy it (see `docs/operations.md`) | Developer | |

### What setting up showed (2026-12-03)

- **The Sanity Free plan offers an Editor API token.** The Action's token `github-actions-video` uses it, which answers the open question under Credentials above.
- **The R2 tokens are Account API tokens**, so they belong to the Designer's account and keep working if the Developer's membership changes. They are listed under Credentials in `docs/setup.md`.
- **Renditions are served from the bucket's `r2.dev` URL for now.** Cloudflare rate-limits `r2.dev` and doesn't cache it, and says it isn't meant for production. That's fine while the site is being built. Before launch, connect a custom domain to the bucket. That needs a domain the Designer owns, set up on Cloudflare. The URLs stored in `video.sources[]` and `poster` change with it, so decide before real videos are uploaded, or plan a migration.

Until step 4 is done, the Studio accepts videos without a file. The Designer can place them in a Project and write their Captions. The Studio warns that they won't appear on the site until they're `ready`.

Building it settled the URL question above: the pipeline stores R2 keys, not URLs (ADR-0003), so connecting a custom domain later needs no migration.

## Sources

- [Cloudflare: Transform videos (Media Transformations), limits and pricing](https://developers.cloudflare.com/stream/transform-videos/)
- [Cloudflare R2: Upload objects (single and multipart limits)](https://developers.cloudflare.com/r2/objects/upload-objects/)
- [Cloudflare R2: Presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [GitHub: GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)