import { headers } from 'next/headers'
import Stripe from 'stripe'
import type { PlannerAccount } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { isAutomaticPublishingOn } from '@/lib/cron-auth'
import { PLANNER_PRICE } from '@/lib/planner/price'
import { PlannerError, stopPlannedPosts, syncTargets } from '@/lib/planner/service'
import { APP_URL } from '@/lib/social/oauth'

// The $39 plan, paid by card through Stripe. Organization.plan stays the one switch the app reads:
// a running subscription sets it to STARTER and an ended one sets it back to FREE.

const key = () => process.env.STRIPE_SECRET_KEY || ''
const getStripe = () => new Stripe(key())

const isTestKey = () => /^(sk|rk)_test_/.test(key())

// Where Stripe sends people back to. Preview sites share the live site's settings, so they use their own address.
function siteUrl(): string {
  const host = headers().get('host')
  return process.env.VERCEL_ENV === 'preview' && host ? `https://${host}` : APP_URL
}

// Test keys need no webhook: a preview site behind a sign-in cannot receive one.
// Real cards are charged only once posts go out by themselves, because that is what people pay for.
export function isCheckoutOpen(): boolean {
  if (!key()) return false
  return isTestKey() || (!!process.env.STRIPE_WEBHOOK_SECRET && isAutomaticPublishingOn())
}

// Stripe keeps retrying a failed card while past_due, so the plan stays on until it gives up.
const RUNNING = ['active', 'trialing', 'past_due']
export const isRunning = (account: Pick<PlannerAccount, 'subscriptionStatus'> | null) =>
  !!account?.subscriptionStatus && RUNNING.includes(account.subscriptionStatus)

const isMissing = (err: unknown) => err instanceof Stripe.errors.StripeError && err.code === 'resource_missing'

export async function startCheckout(organizationId: string, email: string): Promise<string> {
  if (!isCheckoutOpen()) throw new PlannerError('Paid plans are not open yet.', 503)
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { name: true, plan: true, plannerAccount: true },
  })
  if (isRunning(organization.plannerAccount)) return openPortal(organizationId)
  if (organization.plan !== 'FREE') throw new PlannerError('Your workspace already has a paid plan.', 409)

  const stripe = getStripe()
  let customer = organization.plannerAccount?.stripeCustomerId ?? null
  if (customer) {
    try {
      // Two open tabs must not end in two subscriptions
      const open = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 1 })
      if (open.data[0]?.url) return open.data[0].url
    } catch (err) {
      if (!isMissing(err)) throw err
      customer = null // saved with other Stripe keys, such as test keys
    }
  }
  if (!customer) {
    customer = (await stripe.customers.create({ email, name: organization.name, metadata: { organizationId } })).id
    await prisma.plannerAccount.upsert({
      where: { organizationId },
      create: { organizationId, stripeCustomerId: customer },
      update: { stripeCustomerId: customer },
    })
  }
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: PLANNER_PRICE.currency,
          unit_amount: PLANNER_PRICE.cents,
          recurring: { interval: 'month' },
          product_data: { name: 'GrowZen AI Social Planner' },
        },
      },
    ],
    subscription_data: { metadata: { organizationId } },
    success_url: `${siteUrl()}/dashboard/planner?checkout={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/dashboard/planner`,
  })
  if (!session.url) throw new Error('Stripe did not return a checkout address')
  return session.url
}

// What customers can do on Stripe's page. Kept in code, so a new Stripe account needs no setup for it.
async function portalSettings(stripe: Stripe): Promise<string> {
  const saved = await stripe.billingPortal.configurations.list({ active: true, limit: 100 })
  const ours = saved.data.find((c) => c.metadata?.app === 'growzen-planner')
  if (ours) return ours.id
  const created = await stripe.billingPortal.configurations.create({
    metadata: { app: 'growzen-planner' },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
    },
  })
  return created.id
}

// Stripe's own page for changing the card, seeing invoices and cancelling.
export async function openPortal(organizationId: string): Promise<string> {
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  if (!key() || !account?.stripeCustomerId) throw new PlannerError('There is no subscription to manage yet.', 404)
  const stripe = getStripe()
  const session = await stripe.billingPortal.sessions.create({
    customer: account.stripeCustomerId,
    configuration: await portalSettings(stripe),
    return_url: `${siteUrl()}/dashboard/billing`,
  })
  return session.url
}

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : value?.id ?? null)

export class BillingNotClosedError extends Error {}

// Cancels everything at Stripe when a business is deleted. Throws when a running subscription cannot be
// cancelled, because deleting the account anyway would leave the card being charged.
export async function closeBilling(organizationId: string) {
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  if (!account?.stripeCustomerId) return
  try {
    if (!key()) throw new Error('Stripe is not set up here')
    await getStripe().customers.del(account.stripeCustomerId) // this also ends its subscriptions at once
  } catch (err) {
    // A customer made with other keys, such as test keys, cannot be found. That is fine when nothing is running.
    if (!isRunning(account) && (!key() || isMissing(err))) return
    console.error('Could not close billing:', err)
    throw new BillingNotClosedError()
  }
  await prisma.$transaction([
    prisma.plannerAccount.update({
      where: { organizationId },
      data: { stripeCustomerId: null, stripeSubscriptionId: null, subscriptionStatus: 'canceled', cancelAtPeriodEnd: false },
    }),
    prisma.organization.updateMany({ where: { id: organizationId, plan: 'STARTER' }, data: { plan: 'FREE' } }),
  ])
}

// Copies the subscription as Stripe has it now, so repeated or late messages do no harm.
export async function syncSubscription(subscriptionId: string) {
  const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
  const customer = idOf(subscription.customer)
  const account = await prisma.plannerAccount.findFirst({ where: { stripeCustomerId: customer } })
  if (!account || !customer) return // not one of ours
  const { organizationId } = account
  const running = RUNNING.includes(subscription.status)
  // News about an old subscription must not end the current one
  if (!running && account.stripeSubscriptionId && account.stripeSubscriptionId !== subscription.id && isRunning(account)) return

  const end = subscription.items.data[0]?.current_period_end
  await prisma.$transaction([
    prisma.plannerAccount.update({
      where: { organizationId },
      data: {
        stripeSubscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        currentPeriodEnd: end ? new Date(end * 1000) : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
      },
    }),
    // A plan someone set by hand, such as ENTERPRISE, is left alone
    prisma.organization.updateMany({
      where: { id: organizationId, plan: running ? 'FREE' : 'STARTER' },
      data: { plan: running ? 'STARTER' : 'FREE' },
    }),
  ])
  if (running) await syncTargets(organizationId)
  else await stopPlannedPosts(organizationId)
}

// The browser can come back from Stripe before the webhook arrives.
export async function finishCheckout(organizationId: string, sessionId: string) {
  const session = await getStripe().checkout.sessions.retrieve(sessionId)
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  const subscription = idOf(session.subscription)
  if (!subscription || !account?.stripeCustomerId || idOf(session.customer) !== account.stripeCustomerId) {
    throw new PlannerError('We could not find that payment.', 404)
  }
  await syncSubscription(subscription)
}

// Catches up with changes Stripe could not tell us about, whenever someone opens Billing.
export async function refreshSubscription(organizationId: string) {
  if (!key()) return
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  if (!account?.stripeSubscriptionId) return
  try {
    await syncSubscription(account.stripeSubscriptionId)
  } catch (err) {
    console.error('Could not refresh the subscription from Stripe:', err)
  }
}

export async function handleStripeEvent(body: string, signature: string) {
  const event = getStripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET || '')
  if (event.type === 'checkout.session.completed') {
    const subscription = idOf(event.data.object.subscription)
    if (subscription) await syncSubscription(subscription)
  } else if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    await syncSubscription(event.data.object.id)
  }
}
