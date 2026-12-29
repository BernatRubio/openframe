import {defineConfig, envField, fontProviders} from 'astro/config'

export default defineConfig({
  env: {
    schema: {
      SANITY_PROJECT_ID: envField.string({context: 'server', access: 'public', min: 1}),
      SANITY_DATASET: envField.string({
        context: 'server',
        access: 'public',
        default: 'production',
      }),
      VIDEO_BASE_URL: envField.string({context: 'server', access: 'public', url: true}),
    },
  },
  // Downloaded at build time and served from the site itself.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Special Gothic',
      cssVariable: '--font',
      weights: [400, 700],
      // It has no italic.
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
      fallbacks: ['sans-serif'],
    },
  ],
})
