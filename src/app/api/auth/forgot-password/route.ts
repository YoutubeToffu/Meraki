import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { z } from 'zod'
import { findUserByEmail } from '@/lib/accounts'
import { createResetCode, discardResetCode } from '@/lib/password-reset'

export const dynamic = 'force-dynamic'

// Created on use so the build does not need RESEND_API_KEY
const getResend = () => new Resend(process.env.RESEND_API_KEY)

const schema = z.object({
  email: z.string().trim().email(),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { email } = schema.parse(body)

    // The same answer whether or not the account exists or has asked too often
    const user = await findUserByEmail(email)
    const reset = user && (await createResetCode(user.email))
    if (!reset) {
      return NextResponse.json({ message: 'If that email exists, a reset code has been sent.' })
    }

    const { error: sendError } = await getResend().emails.send({
      from: process.env.EMAIL_FROM || 'connect@growzenai.com',
      to: user.email,
      subject: 'Your GrowZen AI password reset code',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
          <h2 style="font-size:24px;font-weight:700;color:#1e293b;margin-bottom:8px">Reset your password</h2>
          <p style="color:#64748b;margin-bottom:24px">Use the code below to reset your GrowZen AI password. It expires in <strong>15 minutes</strong>.</p>
          <div style="background:#f1f5f9;border-radius:8px;padding:24px;text-align:center;letter-spacing:8px;font-size:32px;font-weight:700;color:#1e293b;margin-bottom:24px">
            ${reset.code}
          </div>
          <p style="color:#94a3b8;font-size:13px">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    })

    if (sendError) {
      await discardResetCode(reset.id)
      console.error('Resend error:', sendError)
      return NextResponse.json({ error: 'Failed to send reset code' }, { status: 500 })
    }

    return NextResponse.json({ message: 'If that email exists, a reset code has been sent.' })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 })
    }
    console.error('Forgot password error:', error)
    return NextResponse.json({ error: 'Failed to send reset code' }, { status: 500 })
  }
}
