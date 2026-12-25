export const BUILD_POSTS = '/build-my-posts'
// Opens the same page with the questions for a business without a website
export const NO_WEBSITE = `${BUILD_POSTS}?no-website=1`

const KEY = 'gz_website'

// Carries the address typed on the home page to the Build my posts page, which starts on it at once.
// It is not read from the link, because then any link or crawler could start paid AI work.
// A link with ?website= only fills in the box.

/** Remembers the address and returns the page to open. */
export function handOverWebsite(website: string): string {
  try {
    sessionStorage.setItem(KEY, website)
    return BUILD_POSTS
  } catch {
    return `${BUILD_POSTS}?website=${encodeURIComponent(website)}`
  }
}

/** Gives the address once, so a reload does not start another plan. */
export function takeWebsite(): string | null {
  try {
    const website = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return website
  } catch {
    return null
  }
}

const hostOf = (address: string) => {
  try {
    return new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
}
export const isSameWebsite = (a: string, b: string | null) => !!b && hostOf(a) !== null && hostOf(a) === hostOf(b)
