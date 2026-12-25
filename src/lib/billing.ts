import Stripe from 'stripe'
import type { Prisma } from '@prisma/client'
import { accessOf, accessSelect, isRunning, productsOnSale, RUNNING } from '@/lib/access'
import { prisma } from '@/lib/prisma'
import { isPlannerPostingOn } from '@/lib/cron-auth'
import { PlannerError, stopPlannedPosts, syncTargets } from '@/lib/planner/service'
import { CURRENCY, isProductId, PRODUCT_IDS, PRODUCTS, type ProductId } from '@/lib/products'
import { siteUrl } from '@/lib/site-url'

// Products are paid by card through Stripe, each with its own subscription.
// The planner sets Organization.plan: STARTER while it runs, FREE once it has ended.
// The other products are listed in PlannerAccount.tools while they run.

const key = () => process.env.STRIPE_SECRET_KEY || ''
const getStripe = () => new Stripe(key())

const isTestKey = () => /^(sk|rk)_test_/.test(key())

// Test keys need no webhook: a preview site behind a sign-in cannot receive one.
// Real cards are charged for the planner only once posts go out by themselves, because that is what people pay for.
export function isCheckoutOpen(product: ProductId): boolean {
  if (!key() || !productsOnSale().includes(product)) return false
  return isTestKey() || (!!process.env.STRIPE_WEBHOOK_SECRET && (product !== 'social' || isPlannerPostingOn()))
}

// The first subscriptions were all for the planner and did not say so
function productIn(metadata: Stripe.Metadata | null): ProductId {
  const id = metadata?.product ?? 'social'
  return isProductId(id) ? id : 'social'
}

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : value?.id ?? null)

const isMissing = (err: unknown) => err instanceof Stripe.errors.StripeError && err.code === 'resource_missing'

export async function startCheckout(organizationId: string, email: string, productId: ProductId): Promise<string> {
  const product = PRODUCTS[productId]
  if (!isCheckoutOpen(productId)) throw new PlannerError(`${product.name} is not on sale yet.`, 503)
  await refreshSubscriptions(organizationId) // a payment made in another tab may not have reached us yet
  const organization = await prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { ...accessSelect, name: true, plannerAccount: true },
  })
  if (accessOf(organization).owned.includes(productId)) throw new PlannerError(`You already have ${product.name}.`, 409)

  const stripe = getStripe()
  let customer = organization.plannerAccount?.stripeCustomerId ?? null
  if (customer) {
    try {
      // Two open tabs must not end in two subscriptions
      const open = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })
      const same = open.data.find((o) => o.url && productIn(o.metadata) === productId)
      if (same?.url) return same.url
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
          currency: CURRENCY,
          unit_amount: product.cents,
          recurring: { interval: 'month' },
          product_data: { name: `GrowZen AI ${product.name}` },
        },
      },
    ],
    metadata: { product: productId },
    subscription_data: { metadata: { organizationId, product: productId } },
    // The planner writes the rest of the month as soon as it opens
    success_url: `${await siteUrl()}/dashboard/${productId === 'social' ? 'planner' : 'tools'}?checkout={CHECKOUT_SESSION_ID}`,
    cancel_url: `${await siteUrl()}/dashboard/${productId === 'social' ? 'planner' : 'tools'}`,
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
    return_url: `${await siteUrl()}/dashboard/billing`,
  })
  return session.url
}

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
    if (!isRunning(account) && !account.tools.some(isProductId) && (!key() || isMissing(err))) return
    console.error('Could not close billing:', err)
    throw new BillingNotClosedError()
  }
  await prisma.$transaction([
    prisma.plannerAccount.update({
      where: { organizationId },
      data: { stripeCustomerId: null, stripeSubscriptionId: null, subscriptionStatus: 'canceled', cancelAtPeriodEnd: false, tools: account.tools.filter((t) => !isProductId(t)) },
    }),
    prisma.organization.updateMany({ where: { id: organizationId, plan: 'STARTER' }, data: { plan: 'FREE' } }),
  ])
}

export interface SubscriptionInfo {
  running: boolean
  pastDue: boolean
  endsAt: Date | null
  cancelled: boolean
}
export type Subscriptions = Partial<Record<ProductId, SubscriptionInfo>>

function describe(subscription: Stripe.Subscription): SubscriptionInfo {
  const end = subscription.items.data[0]?.current_period_end
  return {
    running: RUNNING.includes(subscription.status),
    pastDue: subscription.status === 'past_due',
    endsAt: end ? new Date(end * 1000) : null,
    cancelled: subscription.cancel_at_period_end || subscription.cancel_at !== null,
  }
}

// Copies what a customer pays for as Stripe has it now, so repeated or late messages do no harm.
// A subscription that was just made is passed by id, in case Stripe's list does not show it yet.
async function syncCustomer(customer: string, subscriptionId?: string): Promise<Subscriptions> {
  const stripe = getStripe()
  const done = await prisma.$transaction(
    async (tx) => {
      // Locked, so an older answer from Stripe cannot be saved over a newer one
      await tx.$queryRaw`SELECT "organizationId" FROM "PlannerAccount" WHERE "stripeCustomerId" = ${customer} FOR UPDATE`
      const account = await tx.plannerAccount.findUnique({ where: { stripeCustomerId: customer } })
      if (!account) return null // not one of ours
      const { organizationId } = account

      const listed = (await stripe.subscriptions.list({ customer, status: 'all', limit: 100 })).data // newest first
      if (subscriptionId && !listed.some((s) => s.id === subscriptionId)) {
        const made = await stripe.subscriptions.retrieve(subscriptionId)
        if (idOf(made.customer) === customer) listed.unshift(made)
      }
      const current = new Map<ProductId, Stripe.Subscription>()
      for (const id of PRODUCT_IDS) {
        const mine = listed.filter((s) => productIn(s.metadata) === id)
        const best = mine.find((s) => RUNNING.includes(s.status)) ?? mine[0]
        if (best) current.set(id, best)
      }

      const bought = PRODUCT_IDS.filter((id) => id !== 'social' && RUNNING.includes(current.get(id)?.status ?? ''))
      const data: Prisma.PlannerAccountUpdateInput = { tools: [...account.tools.filter((t) => !isProductId(t)), ...bought] }
      const social = current.get('social')
      if (social) {
        const info = describe(social)
        Object.assign(data, { stripeSubscriptionId: social.id, subscriptionStatus: social.status, currentPeriodEnd: info.endsAt, cancelAtPeriodEnd: info.cancelled })
        // A plan someone set by hand, such as ENTERPRISE, is left alone
        await tx.organization.updateMany({
          where: { id: organizationId, plan: info.running ? 'FREE' : 'STARTER' },
          data: { plan: info.running ? 'STARTER' : 'FREE' },
        })
      }
      await tx.plannerAccount.update({ where: { organizationId }, data })
      const { earlier, owned } = accessOf(await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: accessSelect }))
      return {
        organizationId,
        social: social ? RUNNING.includes(social.status) : null,
        emailEnded: account.tools.includes('crm') && !owned.includes('crm') && !earlier,
        subscriptions: Object.fromEntries(Array.from(current, ([id, s]) => [id, describe(s)])) as Subscriptions,
      }
    },
    { timeout: 30_000, maxWait: 10_000 },
  )
  if (!done) return {}
  const { organizationId } = done
  if (done.social) await syncTargets(organizationId)
  else if (done.social === false) await stopPlannedPosts(organizationId)
  if (done.emailEnded) await pauseEmails(organizationId)
  return done.subscriptions
}

// Nothing is deleted, so they can carry on if they buy it again.
async function pauseEmails(organizationId: string) {
  const running = { organizationId, status: 'ACTIVE' as const }
  await prisma.$transaction([
    prisma.sequence.updateMany({ where: running, data: { status: 'PAUSED' } }),
    prisma.aiCampaign.updateMany({ where: running, data: { status: 'PAUSED' } }),
  ])
}

// The browser can come back from Stripe before the webhook arrives.
export async function finishCheckout(organizationId: string, sessionId: string): Promise<ProductId> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId)
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  const subscription = idOf(session.subscription)
  if (!subscription || !account?.stripeCustomerId || idOf(session.customer) !== account.stripeCustomerId) {
    throw new PlannerError('We could not find that payment.', 404)
  }
  await syncCustomer(account.stripeCustomerId, subscription)
  return productIn(session.metadata)
}

// Catches up with changes Stripe could not tell us about, whenever someone opens Billing.
export async function refreshSubscriptions(organizationId: string): Promise<Subscriptions> {
  if (!key()) return {}
  const account = await prisma.plannerAccount.findUnique({ where: { organizationId } })
  if (!account?.stripeCustomerId) return {}
  try {
    return await syncCustomer(account.stripeCustomerId)
  } catch (err) {
    console.error('Could not refresh the subscriptions from Stripe:', err)
    return {}
  }
}

export async function handleStripeEvent(body: string, signature: string) {
  const event = getStripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET || '')
  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const customer = idOf(event.data.object.customer)
    const subscription = event.type === 'checkout.session.completed' ? idOf(event.data.object.subscription) : event.data.object.id
    if (customer) await syncCustomer(customer, subscription ?? undefined)
  }
}
