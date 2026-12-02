---
status: accepted
---

# Videos are uploaded straight to R2, transcoded by ffmpeg in GitHub Actions, and never stored in Sanity

Sanity serves uploaded files as they are, with no transcoding. A Designer's export (often ProRes, which can be gigabytes per minute) would be downloaded by every visitor and would use up Sanity's bandwidth quota. Videos average about one minute, so adaptive streaming isn't needed: an H.264 MP4 with `faststart` plays almost immediately.

The flow:

1. A custom Studio input asks a Cloudflare Worker for a presigned PUT URL and uploads the Master to R2 `masters/`.
2. The Worker triggers a GitHub Action through `repository_dispatch`.
3. The Action uses ffmpeg to produce 1080p and 720p Renditions and a Poster, and writes them to R2 `videos/<id>/`.
4. The Action patches the document's `video` object (`status`, `sources[]`, `poster`, `duration`, `aspectRatio`).
5. The Action deletes the Master.

The `video` object is the record of truth. The custom input shows its `status` (`uploading`, `processing`, `ready`, `failed`) and previews the Renditions from R2. The Worker keeps the R2 and GitHub credentials out of the Studio bundle.

## Considered Options

- **Mux** (`sanity-plugin-mux-input`): the best Studio experience, but the free tier allows only 10 videos and paid use gets expensive.
- **Cloudflare Stream**: managed transcoding, but it's a recurring bill and still needs a custom Studio integration. About as much code as this approach.
- **Raw MP4 uploaded to Sanity**: no code, but it depends on the Designer's export settings and every view counts against Sanity's bandwidth.
- **Upload to Sanity, then delete after transcoding**: drafts, the published version and document history can all still reference the asset, which makes deletion unreliable.

## Consequences

- Masters are not kept. The Designer keeps originals on their own disk, and re-encoding means uploading again.
- R2 has free egress and a free allowance of 10 GB-month storage, 1M Class A and 10M Class B operations (beyond that $0.015/GB-month, $4.50/M and $0.36/M; checked 2026-12-01). About 30 MB of Renditions per video means roughly 300 videos fit in the free tier. Enabling R2 requires a payment method on the account. R2 lives on the Designer's Cloudflare account, the same owner as the Sanity project, so the payment method is theirs.
- GitHub Actions minutes are free for public repos and capped per month for private ones. One encode takes about 1–2 minutes.
- A video takes a few minutes to become `ready` after upload.
- Removing or replacing a video leaves orphaned R2 prefixes. A periodic cleanup job deletes prefixes that no document references.
- Masters must be under 5 GiB, the most a single presigned PUT to R2 allows. The Designer confirmed theirs will be. The Studio input must refuse larger files before uploading, because a presigned URL can't enforce a size. If that ever changes, the upload needs R2 multipart instead.
- Cloudflare Media Transformations can't replace the ffmpeg step. Its input is limited to 100 MB and must be an H.264 MP4, so ProRes Masters don't qualify (checked 2026-12-02, see `docs/research/cloudflare-video-pipeline.md`).
