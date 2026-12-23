---
status: accepted
---

# Videos are uploaded straight to R2, transcoded by ffmpeg in GitHub Actions, and never stored in Sanity

Sanity serves uploaded files as they are, with no transcoding. A Designer's export (often ProRes, which can be gigabytes per minute) would be downloaded by every visitor and would use up Sanity's bandwidth quota. Videos average about one minute, so adaptive streaming isn't needed: an H.264 MP4 with `faststart` plays almost immediately.

The flow:

1. A custom Studio input asks a Cloudflare Worker for a presigned PUT URL. It records the upload ID the Worker chose on the `video` object, with status `uploading`, and uploads the Master to R2 `masters/<uploadId>`.
2. The Worker triggers a GitHub Action through `repository_dispatch`, with the upload ID as the only payload.
3. The Studio sets the status to `processing` once the Worker has accepted the Upload, and the Action does so again when it starts. The Action uses ffmpeg to produce 1080p and 720p Renditions and a Poster, and writes them to R2 `videos/<uploadId>/`.
4. The Action patches the `video` object (`status`, `sources[]`, `posterKey`, `duration`, `aspectRatio`).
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

## Decisions made while building it (2026-12-09)

- **R2 keys, not URLs.** `sources[].key` and `posterKey` hold object keys like `videos/<uploadId>/1080.mp4`. The Studio and the site prepend the bucket's public address from config. Moving from `r2.dev` to a custom domain is then a config change, with no migration.
- **The Designer can replace the Poster.** `poster` is an optional image in Sanity, served through its image pipeline. When it's empty, the site uses `posterKey`: ffmpeg's `thumbnail` pick of the most representative frame in the first five seconds, which skips black openings.
- **The upload ID finds the video, not the document ID.** The Action patches every document version holding the upload ID: the draft, the published Project if it was published while processing, and duplicates. Each patch is guarded by the document's revision and retried, so it never overwrites the Designer's edits. If the Designer chooses another file while one is processing, the old run finds nothing to patch and deletes what it stored.
- **One module owns the video's lifecycle.** The `video` workspace package decides which event moves a video from which status to which, and what each step writes. The Studio, the Worker and the Action all ask it instead of keeping their own rules. It also owns the Master limits, upload IDs, R2 keys and every message the Designer sees. The Studio writes `uploading`, `processing` once the Action has been asked to start (so a reload doesn't look like an interrupted upload), and `failed` when the upload itself fails. The Action writes `processing`, `ready` and its own failures. `ready` is final for its Upload: it wins over an upload error recorded after the files were already sent, and a manual retry of a failed Upload shows `processing` again.
- **The Studio records an upload failure by upload ID**, the same way the Action does, so it lands on the video even after the Designer has left the form.
- **Masters are kept when processing fails**, so the Developer can re-run the workflow. An R2 lifecycle rule deletes `masters/` objects after 2 days. That also covers uploads that were abandoned.
- **Masters share the public bucket.** `r2.dev` serves every object, so a Master can be downloaded at full quality while it's processing, or for up to 2 days after a failure. Doing so needs its upload ID, which is public once its Project is published. Until then the workflow hides it from its public log. We accept this: the ID is a random UUID and the window is short. A separate private bucket for Masters would close it.
- **The Worker checks the Designer's own Sanity session.** It asks Sanity whose it is, and only project members with a role other than Viewer get an upload URL. For the Studio to hold the token, it uses `loginMethod: 'token'`.
- **Renditions are public, so the Action strips their metadata** (GPS, camera). It tone-maps HDR (HLG/PQ) footage to SDR BT.709. Renditions fit a 1920×1080 or 1280×720 box turned to match the video, are never enlarged, and are named by their short side.
- **The clean-up job for orphaned `videos/` prefixes isn’t built yet.**
