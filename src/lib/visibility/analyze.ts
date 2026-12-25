import type { Finding } from './types'

// Turns what we read from a website into findings in plain words. No network here, so it can be tested.

export interface PageRead {
  url: string
  html: string
}

export interface BusinessFacts {
  name: string
  description: string
  area: string | null
}

export interface SiteRead {
  home: PageRead & { ms: number; robotsHeader: string | null }
  text: string // the words of the home page, read in a real browser when needsBrowser
  needsBrowser: boolean
  pages: PageRead[] // a few more pages of the same website
  brokenLinks: string[]
  robots: string | null
  hasSitemap: boolean
  business: BusinessFacts | null
}

const SLOW_MS = 3000

function tags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || []
}

function attribute(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+)))?(?=[\\s/>])`, 'i'))
  return m ? (m[1] ?? m[2] ?? m[3] ?? '').trim() : null
}

const plain = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&#0?39;|&apos;|&rsquo;/gi, "'").replace(/\s+/g, ' ').trim()

const visible = (html: string) => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')

const metaContent = (html: string, key: string) => {
  const tag = tags(html, 'meta').find((t) => (attribute(t, 'name') || attribute(t, 'property') || '').toLowerCase() === key)
  return tag ? plain(attribute(tag, 'content') || '') : ''
}

export const pageTitle = (html: string) => plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '')

const headings = (html: string, levels: string) =>
  Array.from(visible(html).matchAll(new RegExp(`<h([${levels}])\\b[^>]*>([\\s\\S]*?)</h\\1>`, 'gi')), (m) => plain(m[2])).filter(Boolean)

// Whether robots.txt keeps this visitor away from the home page.
export function isBlocked(robots: string | null, agent: string): boolean {
  if (!robots) return false
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let last: 'agent' | 'rule' | null = null
  for (const raw of robots.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i)
    if (!m) continue
    const field = m[1].toLowerCase()
    if (field === 'user-agent') {
      if (last !== 'agent') groups.push({ agents: [], rules: [] })
      groups[groups.length - 1].agents.push(m[2].toLowerCase())
      last = 'agent'
    } else if (groups.length) {
      if (m[2]) groups[groups.length - 1].rules.push({ allow: field === 'allow', path: m[2] })
      last = 'rule'
    }
  }
  const own = groups.filter((g) => g.agents.includes(agent.toLowerCase()))
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)
  const matching = rules.filter((r) => ['/', '/*', '*', '/$'].includes(r.path))
  return matching.some((r) => !r.allow) && !matching.some((r) => r.allow)
}

// Every business-like entry in the page's structured data
function hasBusinessData(html: string): boolean {
  const blocks = Array.from(html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi), (m) => m[1])
  const isBusiness = (value: unknown): boolean => {
    if (Array.isArray(value)) return value.some(isBusiness)
    if (!value || typeof value !== 'object') return false
    const item = value as Record<string, unknown>
    return !!item['@type'] && !!item.name && (!!item.address || !!item.telephone || !!item.areaServed) || Object.values(item).some(isBusiness)
  }
  return blocks.some((b) => {
    try { return isBusiness(JSON.parse(b)) } catch { return false }
  })
}

function hasPhone(text: string): boolean {
  return (text.match(/\+?\(?\d[\d\s().-]{8,}\d/g) || []).some((p) => {
    const digits = p.replace(/\D/g, '').length
    return digits >= 10 && digits <= 15
  })
}

function businessSnippet(url: string, business: BusinessFacts): string {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: business.name,
    description: business.description,
    url: new URL(url).origin,
    telephone: 'YOUR PHONE NUMBER',
    address: 'YOUR FULL ADDRESS',
    ...(business.area ? { areaServed: business.area } : {}),
  }
  // "</script>" inside a description must not end the tag early
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n</script>`
}

export function analyze(site: SiteRead): Finding[] {
  const { home, business } = site
  const html = home.html
  const everyPage = [html, ...site.pages.map((p) => p.html)]
  const findings: Finding[] = []
  const add = (
    id: string, group: Finding['group'], ok: boolean, good: string,
    bad: { title: string; why: string; fix: string; important?: boolean; details?: string[]; copy?: Finding['copy'] },
  ) => {
    const { important = false, title, ...rest } = bad
    findings.push(ok ? { id, group, ok, important, title: good } : { id, group, ok, important, title, ...rest })
  }

  // ── Being found on Google ──
  const robotsMeta = `${metaContent(html, 'robots')} ${metaContent(html, 'googlebot')} ${home.robotsHeader || ''}`
  const hidden = /\b(noindex|none)\b/i.test(robotsMeta)
  add('hidden', 'google', !hidden && !isBlocked(site.robots, 'Googlebot'), 'Google is allowed to show your website', {
    important: true,
    title: 'Your website tells Google to stay away',
    why: 'Google will not show your home page in search, or will show it without a description.',
    fix: hidden
      ? 'In your website settings, look for "Hide from search engines", "Discourage search engines" or "noindex", and switch it off.'
      : 'Your robots.txt file blocks Google. Ask whoever looks after your website to remove "Disallow: /" from it.',
  })
  add('secure', 'google', home.url.startsWith('https:'), 'Your website is secure (https)', {
    important: true,
    title: 'Your website is not secure',
    why: 'Browsers warn visitors that the page is "Not secure", and Google prefers secure websites.',
    fix: 'Ask your website company to switch on the free SSL certificate and send every visitor to the https address.',
  })
  const title = pageTitle(html)
  const generic = /^(home|homepage|home page|index|welcome|untitled|my site|new page)$/i.test(title)
  add('title', 'google', title.length >= 15 && title.length <= 70 && !generic, 'Your home page has a clear title', {
    important: !title || generic,
    title: !title ? 'Your home page has no title' : title.length > 70 ? 'Your page title is too long' : 'Your page title says too little',
    why: `The title is the blue line people click on Google. ${title ? `Yours is "${title.slice(0, 120)}".` : ''}`.trim(),
    fix: 'Say what you do, where you are and your name, in about 60 characters. In most website builders this is in the page\'s SEO settings.',
  })
  const description = metaContent(html, 'description')
  add('description', 'google', description.length >= 50, 'Your home page has a description for Google', {
    title: description ? 'Your description for Google is very short' : 'Your home page has no description for Google',
    why: 'This is the text Google can show under your title. Without a good one, Google picks words from the page itself.',
    fix: 'Write one or two sentences, up to about 155 characters, that say what you offer and why to choose you. It goes in the page\'s SEO settings.',
  })
  // A page drawn by scripts hides its headings, pictures and links from us, so we do not judge them
  if (!site.needsBrowser) {
    add('heading', 'google', headings(html, '1').length > 0, 'Your home page has a main heading', {
      title: 'Your home page has no main heading',
      why: 'The main heading tells visitors and Google what the page is about.',
      fix: 'Pick the biggest line of text at the top of the page and set its style to "Heading 1".',
    })
  }
  const town = business?.area?.split(/,| and |\(/)[0].trim()
  if (town && town.length > 2) {
    add('area', 'google', [title, description, site.text].join(' ').toLowerCase().includes(town.toLowerCase()), `Your home page mentions ${town}`, {
      important: true,
      title: `Your home page does not mention ${town}`,
      why: 'People search for a service together with a place. If the page does not name your area, Google has less reason to show you there.',
      fix: `Add ${town} to your page title and to a sentence near the top of your home page.`,
    })
  }
  const titles = [title, ...site.pages.map((p) => pageTitle(p.html))].filter(Boolean)
  const repeated = titles.filter((t, i) => titles.indexOf(t) !== i)
  if (titles.length > 1) {
    add('same-titles', 'google', repeated.length === 0, 'Your pages have different titles', {
      title: 'Several pages share the same title',
      why: 'Google cannot tell which page answers which search.',
      fix: 'Give each page its own title that says what is on it.',
      details: Array.from(new Set(repeated)),
    })
  }
  add('sitemap', 'google', site.hasSitemap, 'You have a list of pages for Google (sitemap)', {
    title: 'We found no list of your pages for Google',
    why: 'A sitemap helps Google find every page, including new ones.',
    fix: 'Most website builders make one by themselves once you switch it on. On WordPress, a plugin such as Yoast SEO adds it.',
  })

  // ── Turning visitors into customers ──
  add('phone-view', 'customers', /width\s*=\s*device-width/i.test(metaContent(html, 'viewport')), 'Your website is set up for phones', {
    important: true,
    title: 'Your website is not set up for phones',
    why: 'On a phone the page shows tiny, so many visitors leave. Google also ranks the phone version of your website.',
    fix: 'Switch to a mobile-friendly ("responsive") theme, or ask whoever built your website to make it work on phones.',
  })
  const tappable = everyPage.some((h) => /href\s*=\s*["']?tel:/i.test(h))
  const phone = tappable || hasPhone(site.text) || site.pages.some((p) => hasPhone(plain(visible(p.html))))
  add('phone', 'customers', tappable, 'Visitors can tap your phone number to call', {
    title: phone ? 'Your phone number cannot be tapped to call' : 'We found no phone number',
    why: phone ? 'On a phone, people expect to tap a number and call. Copying it by hand loses customers.' : 'People who are ready to buy often want to call.',
    fix: phone ? 'Turn the number into a phone link. In most website builders, choose Link and then Phone.' : 'If customers can call you, put your number at the top of every page as a phone link.',
  })
  add('speed', 'customers', home.ms <= SLOW_MS, 'Your home page answers quickly', {
    title: `Your home page took ${(home.ms / 1000).toFixed(1)} seconds to answer`,
    why: 'Visitors leave slow pages. This was one try from our server, so check it on your phone too.',
    fix: 'Ask your website company why the server is slow. Switching on caching usually helps most.',
  })
  if (!site.needsBrowser) {
    const images = tags(visible(html), 'img')
    const unnamed = images.filter((t) => attribute(t, 'alt') === null).length
    if (images.length > 0) {
      add('pictures', 'customers', unnamed / images.length <= 0.2, 'Your pictures have descriptions', {
        title: `${unnamed} of ${images.length} pictures on your home page have no description`,
        why: 'Blind visitors and Google rely on a short description, called "alt text", to know what a picture shows.',
        fix: 'Open each picture in your website builder and fill in "Alt text", for example "Chocolate birthday cake with candles".',
      })
    }
    add('broken-links', 'customers', site.brokenLinks.length === 0, 'The links we tried all work', {
      important: true,
      title: `${site.brokenLinks.length} ${site.brokenLinks.length === 1 ? 'link leads' : 'links lead'} to a missing page`,
      why: 'Visitors who land on an error page usually leave.',
      fix: 'Correct or remove these links on your home page.',
      details: site.brokenLinks,
    })
  }
  add('share-picture', 'customers', !!metaContent(html, 'og:image'), 'Your website shows a picture when it is shared', {
    title: 'No picture shows when your website is shared',
    why: 'Links on Facebook and WhatsApp get more attention with a picture.',
    fix: 'Add a "social sharing image" in your website settings. 1200 by 630 pixels works well.',
  })

  // ── Being understood by ChatGPT and other AI assistants ──
  const blockedAi = [['OAI-SearchBot', 'ChatGPT'], ['PerplexityBot', 'Perplexity']].filter(([bot]) => isBlocked(site.robots, bot)).map(([, name]) => name)
  add('ai-allowed', 'ai', blockedAi.length === 0, 'ChatGPT and Perplexity are allowed to read your website', {
    important: true,
    title: `Your website keeps ${blockedAi.join(' and ')} out`,
    why: 'An assistant that cannot read your website is much less likely to recommend you.',
    fix: 'Your robots.txt file blocks AI search. Ask whoever looks after your website to allow OAI-SearchBot and PerplexityBot. Some website companies have a switch for "AI crawlers".',
  })
  add('readable', 'ai', !site.needsBrowser, 'AI assistants can read the words on your page', {
    title: 'Your page may look almost empty to AI assistants',
    why: 'Its words appear only after scripts run in a browser. Many AI assistants do not run scripts.',
    fix: 'Ask whoever built your website for "server-side rendering" or "pre-rendering", at least on the home page.',
  })
  add('business-data', 'ai', everyPage.some(hasBusinessData), 'Your business details are in a form computers can read', {
    title: 'Your business details are not in a form computers can read',
    why: 'A small block of hidden code tells Google and AI assistants exactly who you are, where you are and how to reach you.',
    fix: 'Paste this into the custom code or header section of your website. First replace the parts in capital letters.',
    ...(business ? { copy: { label: 'Code to paste', text: businessSnippet(home.url, business) } } : {}),
  })
  const questions = everyPage.flatMap((h) => headings(h, '2-6')).filter((h) => h.endsWith('?')).length
  const faq = questions >= 2 || everyPage.some((h) => /FAQPage|frequently asked|\bfaqs?\b/i.test(h))
  add('questions', 'ai', faq, 'You answer common questions', {
    title: 'We found no answers to common questions',
    why: 'People ask AI assistants full questions, and assistants look for pages that answer them.',
    fix: 'Add a "Common questions" section with 5 questions customers really ask, such as prices, areas you cover and how to book, each with a short answer.',
  })
  return findings
}
