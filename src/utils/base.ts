// Prefix a root-relative path with the site's base path (set by BASE_PATH for
// GitHub Pages, where the site lives under /<repo>/). A no-op when there is none.
export const withBase = (path: string): string =>
  path.startsWith('/') && !path.startsWith('//') ? import.meta.env.BASE_URL.replace(/\/$/, '') + path : path
