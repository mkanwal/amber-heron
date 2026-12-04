import type { AstroIntegration } from 'astro'
import { writeFileSync } from 'node:fs'

interface Options {
  indexing: boolean
}

export const robots = ({ indexing }: Options): AstroIntegration => {
  let site: string | undefined

  return {
    name: 'robots',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site
      },
      'astro:build:done': ({ dir }) => {
        writeFileSync(
          new URL('robots.txt', dir),
          [
            'User-agent: *',
            ...(indexing ? ['Content-Signal: search=yes, ai-input=yes, ai-train=no', 'Allow: /'] : ['Disallow: /']),
            ...(indexing && site ? ['', `Sitemap: ${new URL('sitemap.xml', site).href}`] : []),
            ''
          ].join('\n')
        )
      }
    }
  }
}
