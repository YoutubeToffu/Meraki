export const SITE_URL = 'https://growzenai.com'
export const SITE_NAME = 'GrowZen AI'
export const SITE_TITLE = 'GrowZen AI | More Customers for Local Businesses'
export const SITE_EMAIL = 'connect@growzenai.com'
export const SITE_DESCRIPTION =
  'GrowZen AI helps local and growing businesses get found on Google, answer inquiries faster, follow up until customers book, and bring them back.'

export function absoluteUrl(path = '/') {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
