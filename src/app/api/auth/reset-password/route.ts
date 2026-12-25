import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { findUserByEmail } from '@/lib/accounts'
import { spendResetCode, type CodeCheck } from '@/lib/password-reset'

export const dynamic = 'force-dynamic'

const schema = z.object({
  email: z.string().trim().email(),
  otp: z.string().trim().regex(/^\d{6}$/, 'The code has 6 digits'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
})

const PROBLEMS: Record<Exclude<CodeCheck, 'ok'>, string> = {
  wrong: 'That code is not right. Check it and try again.',
  expired: 'That code is not right or has expired. Please request a new one.',
  locked: 'Too many wrong codes. Please request a new one.',
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { email, otp, newPassword } = schema.parse(body)

    const user = await findUserByEmail(email)
    const check = user ? await spendResetCode(user.email, otp) : 'expired'
    if (!user || check !== 'ok') {
      return NextResponse.json({ error: PROBLEMS[check === 'ok' ? 'expired' : check] }, { status: 400 })
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12)

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    })

    return NextResponse.json({ message: 'Password reset successfully' })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation error', details: error.issues }, { status: 400 })
    }
    console.error('Reset password error:', error)
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 })
  }
}
