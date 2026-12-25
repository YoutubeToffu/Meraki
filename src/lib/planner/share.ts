import crypto from 'crypto'

// The link to a free plan. The plan's own id is the secret in its maker's cookie, so the link carries it encrypted:
// people with the link can read the plan and take a copy, but cannot change or use up the original.

const ID_BYTES = 24
const key = (use: string) =>
  crypto.createHash('sha256').update(`${use}:${process.env.ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET || 'local'}`).digest()

export function shareToken(id: string): string {
  const raw = Buffer.from(id, 'base64url')
  // Made from the id, so a plan always has the same link
  const iv = crypto.createHmac('sha256', key('plan-link-iv')).update(raw).digest().subarray(0, 12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key('plan-link'), iv)
  const body = Buffer.concat([cipher.update(raw), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function sharedId(token: string): string | null {
  const all = Buffer.from(token, 'base64url')
  if (all.length !== 12 + 16 + ID_BYTES) return null
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key('plan-link'), all.subarray(0, 12))
    decipher.setAuthTag(all.subarray(12, 28))
    return Buffer.concat([decipher.update(all.subarray(28)), decipher.final()]).toString('base64url')
  } catch {
    return null
  }
}
