import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { z } from 'zod'
import { CONTACT_TOPICS } from '@/lib/grow'

export const dynamic = 'force-dynamic'

const consultationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(1).max(150),
  service: z.enum([
    '30-Day Growth Sprint',
    'GrowZen AI Growth Engine (monthly)',
    ...Object.values(CONTACT_TOPICS),
    'Not sure yet',
  ]),
  message: z.string().trim().min(10).max(4000),
})

export async function POST(request: Request) {
  try {
    const raw = await request.text()
    if (raw.length > 10_000) {
      return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
    }
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
    }
    const result = consultationSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json({ error: 'Please check the form fields and try again.' }, { status: 400 })
    }
    if (!process.env.RESEND_API_KEY) {
      console.error('Consultation email is not configured: RESEND_API_KEY is missing')
      return NextResponse.json({ error: 'Consultation requests are temporarily unavailable.' }, { status: 503 })
    }

    const { name, email, company, service, message } = result.data
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || 'connect@growzenai.com',
      to: 'connect@growzenai.com',
      replyTo: email,
      subject: 'New GrowZen AI growth inquiry',
      text: `Name: ${name}\nEmail: ${email}\nBusiness: ${company}\nInterested in: ${service}\n\nBusiness & goals:\n${message}`,
    })
    if (error) {
      console.error('Consultation email delivery failed:', error)
      return NextResponse.json({ error: 'We could not send your request. Please try again.' }, { status: 502 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Consultation request failed:', error)
    return NextResponse.json({ error: 'We could not send your request. Please try again.' }, { status: 500 })
  }
}
