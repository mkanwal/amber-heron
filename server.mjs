import { existsSync, readdirSync, readFileSync } from 'node:fs'
import http from 'node:http'
import compression from 'compression'
import { comingSoon } from './splash.mjs'

process.env.ASTRO_NODE_AUTOSTART = 'disabled'

const { handler, options } = await import('./dist/server/entry.mjs')

const client = new URL('./dist/client/', import.meta.url)
const compressed = process.argv.includes('--compress')

const resolveHost = () => {
  if (process.env.HOST) {
    return process.env.HOST
  }

  if (options.host === true) {
    return '0.0.0.0'
  }

  if (typeof options.host === 'string') {
    return options.host
  }

  return 'localhost'
}

const findMarkdown = () => {
  const pages = new Map()

  readdirSync(client, { recursive: true })
    .filter((file) => file === 'index.md' || file.endsWith('/index.md'))
    .forEach((file) => {
      const pathname = `/${file.slice(0, -'index.md'.length)}`

      pages.set(pathname, readFileSync(new URL(file, client), 'utf8'))
    })

  return pages
}

const markdown = findMarkdown()
const llms = existsSync(new URL('llms.txt', client))

const toLinks = (pathname) => {
  const links = [`<${pathname}index.md>; rel="alternate"; type="text/markdown"`]

  if (llms) {
    links.push('</llms.txt>; rel="describedby"; type="text/plain"')
  }

  return links.join(', ')
}

const wantsMarkdown = (request) => {
  const accept = request.headers.accept

  if (typeof accept !== 'string') {
    return false
  }

  return accept.split(',').some((type) => type.trim().split(';')[0] === 'text/markdown')
}

const negotiate = (request, response, next) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    next()
    return
  }

  const { pathname } = new URL(request.url, 'http://localhost')
  const page = markdown.get(pathname)

  if (page === undefined) {
    next()
    return
  }

  response.setHeader('Link', toLinks(pathname))
  response.setHeader('Vary', 'Accept')

  if (!wantsMarkdown(request)) {
    next()
    return
  }

  response.writeHead(200, {
    'Content-Type': 'text/markdown; charset=utf-8',
    'Cache-Control': 'public, max-age=0'
  })
  response.end(request.method === 'HEAD' ? undefined : page)
}

const port = process.env.PORT ? Number(process.env.PORT) : options.port
const host = resolveHost()
const compress = compression()

const server = http.createServer((request, response) => {
  const respond = () =>
    comingSoon(request, response, () => negotiate(request, response, () => handler(request, response)))

  if (compressed) {
    compress(request, response, respond)
    return
  }

  respond()
})

server.listen(port, host, () => {
  console.log(`Server listening on http://${host}:${port}${compressed ? ' with compression' : ''}`)
})
