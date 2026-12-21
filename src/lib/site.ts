export const SITE_URL = 'https://growzenai.com'
export const SITE_NAME = 'GrowZen AI'
export const SITE_TITLE = 'GrowZen AI | Grow Smarter. Grow Faster.'
export const SITE_EMAIL = 'connect@growzenai.com'
export const SITE_DESCRIPTION =
  'GrowZen AI helps local and growing businesses attract customers, automate operations and build smarter growth systems.'

export function absoluteUrl(path = '/') {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
