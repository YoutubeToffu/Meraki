import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { handleStripeEvent } from '@/lib/billing'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// POST /api/billing/webhook - Stripe tells us about payments, failed cards and cancellations
export async function POST(request: Request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Payments are not set up' }, { status: 503 })
  }
  try {
    await handleStripeEvent(await request.text(), request.headers.get('stripe-signature') || '')
    return NextResponse.json({ received: true })
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      return NextResponse.json({ error: 'Bad signature' }, { status: 400 })
    }
    // Stripe sends it again later
    console.error('Stripe webhook error:', error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
