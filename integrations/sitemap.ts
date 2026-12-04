import type { AstroIntegration } from 'astro'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

interface Options {
  indexing: boolean
}

const getMeta = (html: string, pattern: RegExp) => {
  const match = html.match(pattern)

  if (match === null) {
    return null
  }

  const [, content] = match

  return content
}

const isIndexable = (html: string) => {
  const robots = getMeta(html, /<meta name="robots" content="([^"]*)"/)

  if (robots === null) {
    return true
  }

  return !robots.includes('noindex')
}

const toEntry = (location: URL, html: string) => {
  const meta = getMeta(html, /<meta property="og:updated_time" content="([^"]*)"/)
  const fields = []

  if (location.href) {
    fields.push(`<loc>${location.href}</loc>`)
  }

  if (meta !== null) {
    fields.push(`<lastmod>${meta}</lastmod>`)
  }

  return `<url>${fields.join('')}</url>`
}

export const sitemap = ({ indexing }: Options): AstroIntegration => {
  let site: string | undefined

  return {
    name: 'sitemap',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site
      },
      'astro:build:done': ({ dir, pages }) => {
        if (indexing && site) {
          const items = pages
            .map(({ pathname }) => ({
              location: new URL(pathname, site),
              file: new URL(`${pathname}index.html`, dir)
            }))
            .filter(({ file }) => existsSync(file))
            .map(({ location, file }) => ({
              location,
              html: readFileSync(file, 'utf8')
            }))
            .filter(({ html }) => isIndexable(html))

          writeFileSync(
            new URL('sitemap.xml', dir),
            [
              '<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
              ...items.map(({ location, html }) => toEntry(location, html)),
              '</urlset>',
              ''
            ].join('\n')
          )
        }
      }
    }
  }
}
