# Running openframe

How to deploy each part, and what to do when something goes wrong. First-time setup is in [setup.md](setup.md).

## Deploying

### Studio

```sh
pnpm --filter studio run deploy    # publishes https://openframe.sanity.studio
```

Without `run`, pnpm runs its own built-in `deploy` command instead of the Studio's script.

Before deploying, `studio/.env` needs the two video settings as well as the project ID:

- `SANITY_STUDIO_VIDEO_WORKER_URL`: the Worker's address, printed when it's deployed.
- `SANITY_STUDIO_VIDEO_BASE_URL`: the bucket's public address.

Both are compiled into the Studio. That's fine, because neither is a secret.

### Worker

Log in to Cloudflare with your own account, which is a member of the Designer's, then deploy:

```sh
pnpm --filter worker exec wrangler login
pnpm --filter worker run deploy
```

Its settings are in `worker/wrangler.jsonc`, apart from the secrets listed in [setup.md](setup.md#credentials).

### Video Action

The Action needs no deploy step. It runs from `.github/workflows/video.yml` on `main`, using the repository variables and secrets from [setup.md](setup.md#credentials). GitHub only starts it from the default branch, so a change to the workflow takes effect once it's merged.

## When a video fails

The Designer sees why in the Studio, along with a run number at the end of the message. Open that run under **Actions → Video** in GitHub to see the details.

**Retrying without a new upload.** The original stays in R2 for 2 days after a failure. To process it again, open **Actions → Video → Run workflow** and enter the video's upload ID. Find the ID in the Studio's Vision tool with:

```groq
*[_type == "project"].visualMedia[_type == "video"]{uploadId, status, error}
```

**"The video was uploaded, but processing couldn't start".** The Worker's GitHub token has expired or been revoked. Create a new one with the same scope (see [setup.md](setup.md#3-github)), then:

```sh
pnpm --filter worker exec wrangler secret put GITHUB_DISPATCH_TOKEN
```

**A video stays "processing" for more than 50 minutes.** The run was stopped before it could report back, for example because GitHub couldn't install its dependencies. Upload the video again.
