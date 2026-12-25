const SOURCE = 'gz_from'
const COUNTED = 'gz_counted'

function read(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}
function write(key: string, value: string) {
  try { sessionStorage.setItem(key, value) } catch { /* Private windows may refuse */ }
}

/** Where this visit came from: ?ref= or ?utm_source= in the link, or else the site that linked here. The first page decides. */
export function visitSource(fallback?: string): string {
  const known = read(SOURCE)
  if (known) return known
  const params = new URLSearchParams(window.location.search)
  let from = params.get('ref') || params.get('utm_source') || fallback || ''
  if (!from && document.referrer) {
    const host = new URL(document.referrer).hostname.replace(/^(www|m|l|lm|out)\./, '')
    if (host !== window.location.hostname.replace(/^www\./, '')) from = host
  }
  const source = from.slice(0, 80) || 'direct'
  write(SOURCE, source)
  return source
}

/** Counts a visit once, however many pages it opens. */
export function countVisit(fallback?: string) {
  const source = visitSource(fallback)
  if (read(COUNTED)) return
  write(COUNTED, '1')
  fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source }), keepalive: true }).catch(() => {})
}
