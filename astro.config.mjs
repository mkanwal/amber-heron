// @ts-check
import { defineConfig, envField } from 'astro/config'
import mdx from '@astrojs/mdx'
import node from '@astrojs/node'
import { loadEnv } from 'vite'
import { agents } from './integrations/agents'
import { robots } from './integrations/robots'
import { sitemap } from './integrations/sitemap'

const { SITE_URL, SITE_INDEXING } = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '')

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  // Set when publishing to GitHub Pages, where the site lives under /<repo>/.
  base: process.env.BASE_PATH || undefined,
  trailingSlash: 'always',
  build: {
    inlineStylesheets: 'always'
  },
  integrations: [
    mdx(),
    sitemap({
      indexing: SITE_INDEXING === 'true'
    }),
    robots({
      indexing: SITE_INDEXING === 'true'
    }),
    agents({
      indexing: SITE_INDEXING === 'true'
    })
  ],
  adapter: node({
    mode: 'standalone'
  }),
  env: {
    schema: {
      SITE_NAME: envField.string({
        context: 'server',
        access: 'public'
      }),
      SITE_LOCALE: envField.string({
        context: 'server',
        access: 'public'
      }),
      SITE_URL: envField.string({
        context: 'server',
        access: 'public',
        url: true
      }),
      SITE_INDEXING: envField.boolean({
        context: 'server',
        access: 'public',
        default: false
      }),
      CONTACT_TO: envField.string({
        context: 'server',
        access: 'secret',
        optional: true
      }),
      CONTACT_FROM: envField.string({
        context: 'server',
        access: 'secret',
        optional: true
      }),
      GA_ID: envField.string({
        context: 'server',
        access: 'public',
        optional: true,
        startsWith: 'G-'
      }),
      RESEND_API_KEY: envField.string({
        context: 'server',
        access: 'secret',
        optional: true
      })
    }
  },
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use '/src/assets/styles/mixins' as *; @use '/src/assets/styles/modifiers' as *; @use '/src/assets/styles/button' as *;`
        }
      }
    }
  }
})
