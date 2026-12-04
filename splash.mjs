const comingSoonHosts = ['www.florens.bio', 'florens.bio']
const comingSoonPage = '/soon/'
const comingSoonOpen = ['/soon/', '/_astro/', '/fonts/', '/api/']

const hostOf = (request) => {
  const forwarded = request.headers['x-forwarded-host']
  const value = typeof forwarded === 'string' ? forwarded : request.headers.host

  if (typeof value !== 'string') {
    return ''
  }

  return value.split(',')[0].trim().split(':')[0].toLowerCase()
}

const isOpen = (pathname) => {
  if (comingSoonOpen.some((prefix) => pathname.startsWith(prefix))) {
    return true
  }

  return pathname.lastIndexOf('/') === 0 && pathname.includes('.') && !pathname.endsWith('.md')
}

export const comingSoon = (request, response, next) => {
  if (!comingSoonHosts.includes(hostOf(request))) {
    next()
    return
  }

  const { pathname } = new URL(request.url, 'http://localhost')

  if (isOpen(pathname)) {
    next()
    return
  }

  response.writeHead(302, {
    Location: comingSoonPage,
    'Cache-Control': 'no-store'
  })
  response.end()
}
