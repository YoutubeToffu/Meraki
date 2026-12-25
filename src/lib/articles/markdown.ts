// Articles are saved as a small part of Markdown: ## and ### headings, paragraphs, lists,
// bold, italic and links. Everything else is plain text, so the HTML made here is always safe.

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const LINK = /\[([^\[\]]+)\]\((https?:\/\/[^\s()]+)\)/g

function inline(text: string): string {
  // A backslash keeps the next sign as it is. Those signs are set aside while the rest is read.
  const kept: string[] = []
  const safe = text.replace(/\u0000/g, '').replace(/\\([\\*_[\]#+\-.()])/g, (_, c) => `\u0000${kept.push(c) - 1}\u0000`)
  return escapeHtml(safe)
    .replace(LINK, '<a href="$2">$1</a>')
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(?=\S)(.+?)(?<=\S)\*/g, '<em>$1</em>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => escapeHtml(kept[Number(i)]))
}

export function markdownToHtml(markdown: string): string {
  const out: string[] = []
  let paragraph: string[] = []
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null
  const flush = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`)
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`)
    paragraph = []
    list = null
  }
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim()
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    const item = line.match(/^(?:([-*+])|\d{1,3}[.)])\s+(.+)$/)
    if (!line) {
      // A blank line between two list items does not end the list
      if (!list) flush()
    } else if (heading) {
      flush()
      const tag = heading[1].length > 2 ? 'h3' : 'h2' // the title is the only h1
      out.push(`<${tag}>${inline(heading[2].replace(/\s+#+$/, ''))}</${tag}>`)
    } else if (item) {
      const tag = item[1] ? 'ul' : 'ol'
      if (paragraph.length || (list && list.tag !== tag)) flush()
      list ??= { tag, items: [] }
      list.items.push(item[2])
    } else {
      if (list) flush()
      paragraph.push(line)
    }
  }
  flush()
  return out.join('\n')
}

// Some languages have no spaces between words, so long text counts as well
export const wordCount = (markdown: string) =>
  Math.max(markdown.split(/\s+/).filter((w) => /[^#*\-.\d)]/.test(w)).length, Math.round(markdown.length / 9))

const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase() } catch { return '' }
}

// AI makes up addresses, so only links to the business's own website stay.
export function keepOwnLinks(markdown: string, website: string | null): string {
  const own = website ? hostOf(website) : ''
  return markdown.replace(LINK, (link, label, url) => (own && hostOf(url) === own ? link : label))
}
