// Turns what is in the editor back into the Markdown an article is saved as.

const escape = (text: string) => text.replace(/([\\*[\]])/g, '\\$1')

// Bold and italic marks must touch the words, so spaces move outside them
function wrap(inner: string, mark: string): string {
  const [, before, words, after] = inner.match(/^(\s*)([\s\S]*?)(\s*)$/)!
  return words ? `${before}${mark}${words}${mark}${after}` : inner
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escape((node.textContent || '').replace(/[\s\u00a0]+/g, ' '))
  if (!(node instanceof HTMLElement)) return ''
  const inner = Array.from(node.childNodes).map(inline).join('')
  switch (node.tagName) {
    case 'BR': return ' '
    case 'B': case 'STRONG': return wrap(inner, '**')
    case 'I': case 'EM': return wrap(inner, '*')
    case 'A': {
      const href = (node.getAttribute('href') || '').replace(/\(/g, '%28').replace(/\)/g, '%29')
      return /^https?:\/\/\S+$/.test(href) && inner.trim() ? `[${inner.trim()}](${href})` : inner
    }
    default: return inner
  }
}

const BLOCKS = /^(H[1-6]|P|DIV|UL|OL|BLOCKQUOTE)$/

export function htmlToMarkdown(root: HTMLElement): string {
  const out: string[] = []
  let loose = '' // text the browser left outside any paragraph
  const paragraph = (text: string) => {
    // A paragraph that starts like a heading or a list stays a paragraph
    const clean = text.trim().replace(/^([#+-])(?=\s|#)/, '\\$1').replace(/^(\d{1,3})([.)])(?=\s)/, '$1\\$2')
    if (clean) out.push(clean)
  }
  const flush = () => {
    paragraph(loose)
    loose = ''
  }
  const walk = (parent: Node) => {
    for (const node of Array.from(parent.childNodes)) {
      const tag = node instanceof HTMLElement ? node.tagName : ''
      if (!BLOCKS.test(tag)) {
        loose += inline(node)
        continue
      }
      flush()
      if (tag === 'UL' || tag === 'OL') {
        const items = Array.from((node as HTMLElement).querySelectorAll('li')).map((li) => inline(li).trim()).filter(Boolean)
        if (items.length) out.push(items.map((t, i) => (tag === 'OL' ? `${i + 1}. ${t}` : `- ${t}`)).join('\n'))
      } else if (/^H/.test(tag)) {
        const text = inline(node).trim()
        if (text) out.push(`${tag > 'H2' ? '###' : '##'} ${text}`)
      } else if (Array.from(node.childNodes).some((c) => c instanceof HTMLElement && BLOCKS.test(c.tagName))) {
        walk(node)
        flush()
      } else {
        paragraph(inline(node))
      }
    }
  }
  walk(root)
  flush()
  return out.join('\n\n')
}
