import type { AstroIntegration } from 'astro'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { NodeHtmlMarkdown } from 'node-html-markdown'
import { parse } from 'node-html-parser'
import type { HTMLElement } from 'node-html-parser'

interface Options {
  indexing: boolean
}

interface Page {
  location: URL
  markdown: URL
  title: string
  description: string
  content: string
}

const hidden = [
  '[data-markdown="hidden"]',
  '[aria-hidden="true"]:not([data-markdown="visible"])',
  'nav',
  'form',
  'button',
  'svg',
  'script',
  'style',
  'template',
  'img[alt=""]'
]

const getMeta = (document: HTMLElement, selector: string) => {
  const element = document.querySelector(selector)

  if (element === null) {
    return ''
  }

  return element.getAttribute('content') ?? ''
}

const isIndexable = (document: HTMLElement) => !getMeta(document, 'meta[name="robots"]').includes('noindex')

const toAbsolute = (main: HTMLElement, site: string) => {
  main.querySelectorAll('a[href], img[src]').forEach((element) => {
    const attribute = element.tagName === 'IMG' ? 'src' : 'href'
    const value = element.getAttribute(attribute)

    if (value !== undefined && value.startsWith('/')) {
      element.setAttribute(attribute, new URL(value, site).href)
    }
  })
}

const toMarkdown = (document: HTMLElement, site: string) => {
  const main = document.querySelector('main')

  if (main === null) {
    return ''
  }

  hidden.forEach((selector) => {
    main.querySelectorAll(selector).forEach((element) => element.remove())
  })

  toAbsolute(main, site)

  return NodeHtmlMarkdown.translate(main.innerHTML)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const toPage = ({ location, markdown, title, description, content }: Page) =>
  [
    '---',
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    `url: ${location.href}`,
    `markdown: ${markdown.href}`,
    '---',
    '',
    content,
    ''
  ].join('\n')

const toIndex = (name: string, pages: Page[]) => {
  const [home] = pages

  return [
    `# ${name}`,
    '',
    `> ${home.description}`,
    '',
    'Every page is also available as Markdown, either at the address below or by requesting the page with the `Accept: text/markdown` header.',
    '',
    '## Pages',
    '',
    ...pages.map(({ markdown, title, description }) => `- [${title}](${markdown.href}): ${description}`),
    ''
  ].join('\n')
}

export const agents = ({ indexing }: Options): AstroIntegration => {
  let site: string | undefined

  return {
    name: 'agents',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site
      },
      'astro:build:done': ({ dir, pages: routes }) => {
        if (!indexing || !site) {
          return
        }

        const origin = site

        const pages = routes
          .map(({ pathname }) => ({
            pathname,
            file: new URL(`${pathname}index.html`, dir)
          }))
          .filter(({ file }) => existsSync(file))
          .map(({ pathname, file }) => ({
            pathname,
            document: parse(readFileSync(file, 'utf8'))
          }))
          .filter(({ document }) => isIndexable(document))
          .map(({ pathname, document }) => ({
            location: new URL(pathname, origin),
            markdown: new URL(`${pathname}index.md`, origin),
            title: getMeta(document, 'meta[property="og:title"]'),
            description: getMeta(document, 'meta[property="og:description"]'),
            name: getMeta(document, 'meta[property="og:site_name"]'),
            content: toMarkdown(document, origin)
          }))
          .sort((first, second) => first.location.pathname.length - second.location.pathname.length)

        if (pages.length === 0) {
          return
        }

        pages.forEach((page) => {
          writeFileSync(new URL(`.${page.location.pathname}index.md`, dir), toPage(page))
        })

        writeFileSync(new URL('llms.txt', dir), toIndex(pages[0].name, pages))
      }
    }
  }
}
