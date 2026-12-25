// Builds the raw email that the Gmail API expects.
export interface MimeInput {
  from: string
  to: string
  subject: string
  html: string
  replyTo?: string
  headers?: Record<string, string>
}

// A line break in a header would let its value add headers of its own
const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ').trim()

// RFC 2047: headers are ASCII only, in chunks of at most 75 characters
function encodeWords(value: string): string {
  const text = oneLine(value)
  if (/^[\x20-\x7e]*$/.test(text)) return text
  const chunks: string[] = []
  let chunk = ''
  for (const char of Array.from(text)) {
    if (Buffer.byteLength(chunk + char) > 45) {
      chunks.push(chunk)
      chunk = ''
    }
    chunk += char
  }
  chunks.push(chunk)
  return chunks.map((c) => `=?UTF-8?B?${Buffer.from(c).toString('base64')}?=`).join('\r\n ')
}

function encodeAddress(value: string): string {
  const match = oneLine(value).match(/^(.*)<([^<>]+)>$/)
  if (!match) return oneLine(value)
  const name = match[1].trim().replace(/["\\]/g, '')
  if (!name) return match[2].trim()
  const encoded = encodeWords(name)
  return `${encoded === name ? `"${name}"` : encoded} <${match[2].trim()}>`
}

export function buildMimeMessage({ from, to, subject, html, replyTo, headers = {} }: MimeInput): string {
  const body = Buffer.from(html).toString('base64').replace(/.{76}/g, '$&\r\n')
  return [
    `From: ${encodeAddress(from)}`,
    `To: ${encodeAddress(to)}`,
    ...(replyTo ? [`Reply-To: ${encodeAddress(replyTo)}`] : []),
    `Subject: ${encodeWords(subject)}`,
    ...Object.entries(headers).map(([name, value]) => `${name}: ${oneLine(value)}`),
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
  ].join('\r\n')
}
