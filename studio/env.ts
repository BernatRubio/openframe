// Set in studio/.env (see .env.example). SANITY_STUDIO_* variables are also baked into the deployed bundle,
// so none of these may be secret.
// The fallback lets schema checks run before the project exists. The Studio itself won't load with it.
export const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'unset'
export const dataset = process.env.SANITY_STUDIO_DATASET || 'production'

// The video pipeline (ADR-0003). Without them the Studio still works, but videos can't be uploaded or previewed.
/** The Cloudflare Worker that hands out upload URLs, e.g. https://openframe-video.<subdomain>.workers.dev */
export const videoWorkerUrl = process.env.SANITY_STUDIO_VIDEO_WORKER_URL || undefined
/** Where R2 serves Renditions and Posters, e.g. https://pub-<hash>.r2.dev, or the bucket's custom domain. */
export const videoBaseUrl = process.env.SANITY_STUDIO_VIDEO_BASE_URL || undefined
