# Setting up openframe

This is done once, when the project is created or moves to new accounts. Both the Sanity project and the Cloudflare account belong to the Designer. The Developer is invited to each as a member, so the Designer keeps ownership of their content and media whoever works on the code.

The Designer's steps all happen in the browser. The Developer's need a terminal.

## 1. Sanity

**Designer**

1. Sign up or log in at [sanity.io/manage](https://www.sanity.io/manage).
2. Create a project called `openframe` on the Free plan, with a dataset named `production` set to **public**. The site reads published content without a token.
3. Under **Members**, invite the Developer as **Administrator**.
4. Send the Developer the **Project ID** from the project's overview page.

**Developer**

1. Put the Project ID in `studio/.env` as `SANITY_STUDIO_PROJECT_ID` (copy `studio/.env.example` first), and in `site/.env` as `SANITY_PROJECT_ID` (copy `site/.env.example`).
2. Under **API → Tokens**, create a token called `github-actions-video` with the **Editor** role. The video Action uses it to record progress on videos.

## 2. Cloudflare R2

Videos are stored in R2 on the Designer's Cloudflare account ([ADR-0003](adr/0003-video-pipeline-r2.md)).

**Designer**

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Open **R2** and enable it. Cloudflare asks for a payment method, but normal use stays within the free tier.
3. Under **Manage Account → Members**, invite the Developer as **Administrator**.
4. Send the Developer the **Account ID** from the R2 overview page.

**Developer**, under R2 → `openframe` → **Settings**:

1. Create the bucket `openframe`.
2. Add a **CORS rule** that allows `PUT` from `https://openframe.sanity.studio` and `http://localhost:3333`, with the `Content-Type` header. The Studio uploads videos straight from the browser.
3. Turn on **public access** through the `r2.dev` address. Before launch, connect a custom domain instead (see [the research notes](research/cloudflare-video-pipeline.md)). Either way, this address is the Studio's `SANITY_STUDIO_VIDEO_BASE_URL` and the site's `VIDEO_BASE_URL`.
4. Add an **object lifecycle rule**: prefix `masters/`, delete objects 2 days after upload. This removes the originals of uploads that were abandoned or failed. Originals of finished videos are deleted straight away.
5. Under **Manage API tokens**, create two tokens, both with **Object Read & Write** on the `openframe` bucket: `openframe-worker` and `openframe-action`. Giving the Worker and the Action a token each means either can be revoked without breaking the other.

## 3. GitHub

Create a fine-grained personal access token for this repository only, with **Contents: read and write**. The Worker uses it to start the video Action.

## Credentials

The repository is public, and so are its Actions logs. No credential is ever committed, pasted into an issue or printed in a log. The IDs in the first two rows aren't secret.

| Name | Used by | Stored in |
| --- | --- | --- |
| Sanity Project ID | Studio, site, Action | `studio/.env` (`SANITY_STUDIO_PROJECT_ID`), `site/.env` (`SANITY_PROJECT_ID`), repository variable `SANITY_PROJECT_ID` |
| R2 Account ID, bucket name | Worker, Action | `worker/wrangler.jsonc`, repository variables `R2_ACCOUNT_ID` and `R2_BUCKET` |
| Sanity token `github-actions-video` | Action | Actions secret `SANITY_API_TOKEN` |
| R2 token `openframe-action` | Action: reads originals, writes Renditions, deletes what it no longer needs | Actions secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| R2 token `openframe-worker` | Worker: signs upload URLs | Worker secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` |
| GitHub token | Worker: starts the video Action | Worker secret `GITHUB_DISPATCH_TOKEN` |

Cloudflare and GitHub never show a secret again after it's saved, so the Developer also keeps the values in their password manager.

Set them from your own terminal, so each value is typed into a prompt rather than echoed:

```sh
gh variable set SANITY_PROJECT_ID          # and R2_ACCOUNT_ID, R2_BUCKET
gh secret set SANITY_API_TOKEN             # and R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
pnpm --filter worker exec wrangler secret put R2_ACCESS_KEY_ID   # and R2_SECRET_ACCESS_KEY, GITHUB_DISPATCH_TOKEN
```

The Worker doesn't need a credential to know who is uploading. The Studio sends the Designer's own Sanity session, and the Worker asks Sanity whose it is. Only project members with a role other than Viewer can upload.

Once this is done, deploy everything as described in [operations.md](operations.md).
