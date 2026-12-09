# openframe

A portfolio website whose text and media are fully controlled by the Designer, while only the Developer changes code. Terms are defined in [`GLOSSARY.md`](GLOSSARY.md). Decisions are in [`docs/adr/`](docs/adr).

| Folder | What |
| --- | --- |
| `studio/` | The Studio (Sanity), where the Designer edits all content. See ADR-0001 and ADR-0006. |
| `worker/` | The Cloudflare Worker that hands the Studio upload URLs for videos. See ADR-0003. |
| `action/` | The GitHub Action that turns an uploaded video into web-ready Renditions and a Poster (`.github/workflows/video.yml`). See ADR-0003. |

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
pnpm --filter studio run deploy      # publishes the Studio to https://openframe.sanity.studio
```

`run` is needed: without it pnpm runs its own built-in `deploy` command instead of the script.

Then the Designer works at `https://openframe.sanity.studio`, logging in with their Sanity account.

## Setting up Cloudflare (for videos)

R2 lives on the Designer's Cloudflare account, the same owner as the Sanity project (ADR-0003).

**Designer** (in the browser, no command line):

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Open **R2** and enable it. This asks for a payment method; normal use stays within the free tier.
3. In **Manage Account → Members**, invite the Developer as **Administrator**.
4. Send the Developer the **Account ID** shown on the R2 overview page.

**Developer** (the bucket's rules are under R2 → `openframe` → **Settings**):

1. Create the bucket `openframe`.
2. Add a CORS rule: allow `PUT` from `https://openframe.sanity.studio` and `http://localhost:3333`, with the `Content-Type` header.
3. Turn on **Public access** through the `r2.dev` URL, or connect a custom domain before launch (see `docs/research/cloudflare-video-pipeline.md`). That address is `SANITY_STUDIO_VIDEO_BASE_URL`.
4. Add an **object lifecycle rule**: prefix `masters/`, delete objects 2 days after upload. It removes Masters of uploads that were abandoned or failed. Masters of finished videos are deleted straight away.
5. Create the R2 API tokens and the other credentials listed below.

## Deploying the video pipeline

The pipeline is the Studio's video input, the Worker and the Action (ADR-0003). They need the credentials in the next section.

**Worker.** Log in to Cloudflare with your own account, which is a member of the Designer's:

```sh
pnpm --filter worker exec wrangler login
pnpm --filter worker exec wrangler secret put R2_ACCESS_KEY_ID       # openframe-worker
pnpm --filter worker exec wrangler secret put R2_SECRET_ACCESS_KEY
pnpm --filter worker exec wrangler secret put GITHUB_DISPATCH_TOKEN
pnpm --filter worker run deploy      # prints the Worker's URL
```

The rest of its settings, none of them secret, are in `worker/wrangler.jsonc`.

**Action.** Set its variables and secrets, from your own terminal:

```sh
gh variable set SANITY_PROJECT_ID   # then R2_ACCOUNT_ID, R2_BUCKET
gh secret set SANITY_API_TOKEN      # then R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (openframe-action)
```

GitHub runs `repository_dispatch` workflows only from the default branch, so the Action runs once `video.yml` is on `main`.

**Studio.** Fill in `SANITY_STUDIO_VIDEO_WORKER_URL` (the Worker's URL) and `SANITY_STUDIO_VIDEO_BASE_URL` (the bucket's public URL) in `studio/.env`, then deploy the Studio. Both end up in the bundle, which is fine: neither is a secret.

**When something goes wrong:**

- A failed video tells the Designer to upload it again. Its message ends with the run number. Find that run under **Actions → Video** to see why.
- To retry without a new upload, while the Master is still in R2 (2 days): **Actions → Video → Run workflow**, with the video's `uploadId`. Find the ID in the Studio's Vision tool: `*[_type == "project"].visualMedia[_type == "video"]{uploadId, status}`.
- The GitHub token expires. Then uploads end with "The video was uploaded, but processing couldn't start". Make a new token with the same scope and run `wrangler secret put GITHUB_DISPATCH_TOKEN` again.

## Credentials

No credential is ever committed, pasted into an issue or printed in a log. The repo is public, so GitHub Actions logs are public too. The IDs in the first two rows aren't secret.

| Name | Used by | Created in | Scope | Stored in |
| --- | --- | --- | --- | --- |
| Sanity Project ID | Studio, site, Action | Designer's Sanity project | — | `studio/.env` (`SANITY_STUDIO_PROJECT_ID`), repo variable `SANITY_PROJECT_ID` |
| R2 Account ID, bucket name | Worker, Action | Designer's Cloudflare account | — | repo variables `R2_ACCOUNT_ID`, `R2_BUCKET` |
| Sanity token `github-actions-video` | Action, to patch `video` objects | sanity.io/manage → API → Tokens | Editor | Actions secret `SANITY_API_TOKEN` |
| R2 token `openframe-action` | Action, to read Masters, write Renditions, and delete Masters and abandoned Renditions | R2 → Manage API tokens | Object Read & Write, bucket `openframe` | Actions secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| R2 token `openframe-worker` | Worker, to sign upload URLs | R2 → Manage API tokens | Object Read & Write, bucket `openframe` | Worker secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| GitHub token | Worker, to send `repository_dispatch` | GitHub → fine-grained personal access token | this repo only, Contents: read and write | Worker secret `GITHUB_DISPATCH_TOKEN` |

The Worker and the Action each have their own R2 token, so either can be revoked without breaking the other. The Developer also keeps the Worker's secrets in their password manager, because Cloudflare can't show them again.

The Worker accepts the Designer's own Sanity session as proof of who is uploading: the Studio sends it with each request, and the Worker asks Sanity whose it is. Only project members with a role other than Viewer get an upload URL.

Set secrets from your own terminal, so the value is typed into a prompt and never echoed: `gh secret set SANITY_API_TOKEN` (and likewise for the others), or `wrangler secret put <NAME>` for the Worker.

## Checks

```sh
pnpm check   # typecheck, tests, schema validation, formatting
```

## What the Designer can upload today

- **Images** for Visual Media, the Slideshow, the Manifesto and the CV portrait. Upload full-resolution originals: the site requests resized versions from Sanity.
- **PDFs** for a Project's Book. Export them for screen, because visitors download the whole file.
- **Videos** for Visual Media, as the exported file (ProRes or H.264, `.mov` or `.mp4`), at most 5 GiB (5.3 GB). The video is uploaded to R2, not Sanity, and prepared for the web in a few minutes: 1080p and 720p versions and a Poster frame. Keep the original: it is deleted once the video is ready. To choose the Poster yourself, upload an image in the video's **Poster** field. See ADR-0003.
