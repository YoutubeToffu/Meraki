import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

// Reset codes are only 6 digits, so both the guesses and the number of codes are limited.
// PasswordResetToken.token holds "<wrong guesses so far>:<hash of the code>", or "used:<id>" once spent.

const VALID_MS = 15 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const RESEND_WAIT_MS = 60 * 1000
const GUESSES_PER_CODE = 5
const CODES_PER_DAY = 10

// A new code, or null when this address has asked too often.
export async function createResetCode(email: string): Promise<{ id: string; code: string } | null> {
  const code = crypto.randomInt(100_000, 1_000_000).toString()
  const hash = await bcrypt.hash(code, 10)
  return prisma.$transaction(async (tx) => {
    // One at a time per address, so many requests at once cannot get past the limits
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`password-reset:${email}`}))`
    const now = Date.now()
    await tx.passwordResetToken.deleteMany({ where: { email, createdAt: { lt: new Date(now - DAY_MS) } } })
    const recent = await tx.passwordResetToken.findMany({ where: { email }, orderBy: { createdAt: 'desc' } })
    if (recent.length >= CODES_PER_DAY) return null
    if (recent[0] && now - recent[0].createdAt.getTime() < RESEND_WAIT_MS) return null
    const { id } = await tx.passwordResetToken.create({
      data: { email, token: `0:${hash}`, expiresAt: new Date(now + VALID_MS) },
    })
    return { id, code }
  })
}

// For a code that could not be delivered
export const discardResetCode = (id: string) => prisma.passwordResetToken.deleteMany({ where: { id } })

export type CodeCheck = 'ok' | 'wrong' | 'expired' | 'locked'

// Spends the code when it is right, so it works only once.
export async function spendResetCode(email: string, code: string): Promise<CodeCheck> {
  const saved = await prisma.passwordResetToken.findFirst({ where: { email }, orderBy: { createdAt: 'desc' } })
  const match = saved?.token.match(/^(\d+):(.+)$/)
  if (!saved || !match || saved.expiresAt < new Date()) return 'expired'
  const guesses = Number(match[1])
  if (guesses >= GUESSES_PER_CODE) return 'locked'

  // Count the guess before checking it. Guesses sent at the same moment share one count, and only one goes through.
  const counted = `${guesses + 1}:${match[2]}`
  const claim = await prisma.passwordResetToken.updateMany({
    where: { id: saved.id, token: saved.token },
    data: { token: counted },
  })
  if (claim.count === 0 || !(await bcrypt.compare(code, match[2]))) return 'wrong'

  const spent = await prisma.passwordResetToken.updateMany({
    where: { id: saved.id },
    data: { token: `used:${saved.id}` },
  })
  return spent.count === 1 ? 'ok' : 'expired'
}
