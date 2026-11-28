export const SITE_URL = 'https://growzenai.com'
export const SITE_NAME = 'GrowZen AI'
export const SITE_EMAIL = 'connect@growzenai.com'
export const SITE_DESCRIPTION =
  'GrowZen AI helps AI-native and SaaS startups turn great products into paying customers with market intelligence, positioning, acquisition, content, conversion, and growth analytics.'

export function absoluteUrl(path = '/') {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
