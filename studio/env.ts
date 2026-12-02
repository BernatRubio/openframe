// Set in studio/.env (see .env.example). SANITY_STUDIO_* variables are also baked into the deployed bundle.
// The fallback lets schema checks run before the project exists. The Studio itself won't load with it.
export const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'unset'
export const dataset = process.env.SANITY_STUDIO_DATASET || 'production'
