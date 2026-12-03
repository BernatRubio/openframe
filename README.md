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

**Developer**:

1. Create the bucket `openframe`.
2. Add a CORS rule to the bucket: allow `PUT` from `https://openframe.sanity.studio` and `http://localhost:3333`, with the `Content-Type` header.
3. Create the R2 API tokens and the other credentials listed below.

## Credentials

No credential is ever committed, pasted into an issue or printed in a log. The repo is public, so GitHub Actions logs are public too. The IDs in the first two rows aren't secret.

| Name | Used by | Created in | Scope | Stored in |
| --- | --- | --- | --- | --- |
| Sanity Project ID | Studio, site, Action | Designer's Sanity project | — | `studio/.env` (`SANITY_STUDIO_PROJECT_ID`), repo variable `SANITY_PROJECT_ID` |
| R2 Account ID, bucket name | Worker, Action | Designer's Cloudflare account | — | repo variables `R2_ACCOUNT_ID`, `R2_BUCKET` |
| Sanity token `github-actions-video` | Action, to patch `video` objects | sanity.io/manage → API → Tokens | Editor | Actions secret `SANITY_API_TOKEN` |
| R2 token `openframe-action` | Action, to read Masters, write Renditions and delete Masters | R2 → Manage API tokens | Object Read & Write, bucket `openframe` | Actions secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| R2 token `openframe-worker` | Worker, to sign upload URLs | R2 → Manage API tokens | Object Read & Write, bucket `openframe` | Worker secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| GitHub token | Worker, to send `repository_dispatch` | GitHub → fine-grained personal access token | this repo only, Contents: read and write | Worker secret `GITHUB_DISPATCH_TOKEN` |

The Worker and the Action each have their own R2 token, so either can be revoked without breaking the other. Until the Worker is built, its secrets are kept in the Developer's password manager.

Set secrets from your own terminal, so the value is typed into a prompt and never echoed: `gh secret set SANITY_API_TOKEN` (and likewise for the others), or `wrangler secret put <NAME>` for the Worker.

## Checks

```sh
pnpm check   # typecheck, tests, schema validation, formatting
```

## What the Designer can upload today

- **Images** for Visual Media, the Slideshow, the Manifesto and the CV portrait. Upload full-resolution originals: the site requests resized versions from Sanity.
- **PDFs** for a Project's Book. Export them for screen, because visitors download the whole file.
- **Videos: not yet.** A video can be added to a Project and captioned, but its file can only be uploaded once the Cloudflare part of the pipeline is built. See ADR-0003 and [`docs/research/cloudflare-video-pipeline.md`](docs/research/cloudflare-video-pipeline.md).
