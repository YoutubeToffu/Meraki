export const OUTREACH_STATUSES = [
  'NEW',
  'DM_SENT',
  'ACCEPTED',
  'REPLIED',
  'CALL_BOOKED',
  'CUSTOMER',
  'LOST',
  'UNSUBSCRIBED',
] as const

export const ALL_LEAD_STATUSES = [
  ...OUTREACH_STATUSES,
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
] as const

export const STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  DM_SENT: 'DM Sent',
  ACCEPTED: 'Accepted',
  REPLIED: 'Replied',
  CALL_BOOKED: 'Call Booked',
  CUSTOMER: 'Customer',
  LOST: 'Lost',
  UNSUBSCRIBED: 'Do Not Contact',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Qualified',
  PROPOSAL: 'Proposal',
  NEGOTIATION: 'Negotiation',
  WON: 'Won',
}

const FOLLOW_UP_DAYS = 3

export function endOfToday(): Date {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d
}
const EARLY_STAGES = ['NEW', 'CONTACTED', 'DM_SENT', 'ACCEPTED']

// Accepts 'YYYY-MM-DD' or ISO strings; empty/null clears the value
export function parseDateInput(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value.trim() === '') return null
  const d = new Date(value)
  return isNaN(d.getTime()) ? undefined : d
}

type OutreachState = {
  status: string
  replied: boolean
  callBooked: boolean
  lastContactedAt: Date | null
  nextFollowUp: Date | null
}

// Keeps status, flags and dates consistent when one of them changes
export function applyOutreachRules(existing: OutreachState | null, data: Record<string, any>) {
  const out = { ...data }
  const prev: OutreachState = existing ?? {
    status: 'NEW',
    replied: false,
    callBooked: false,
    lastContactedAt: null,
    nextFollowUp: null,
  }
  const now = new Date()

  const statusChanged = out.status !== undefined && out.status !== prev.status

  if (out.callBooked === true && !prev.callBooked && !statusChanged) {
    out.status = 'CALL_BOOKED'
  }
  if (out.replied === true && !prev.replied && !statusChanged && EARLY_STAGES.includes(out.status ?? prev.status)) {
    out.status = 'REPLIED'
  }

  if (out.status === 'DM_SENT' && prev.status !== 'DM_SENT') {
    if (out.lastContactedAt === undefined && !prev.lastContactedAt) out.lastContactedAt = now
    if (out.nextFollowUp === undefined && !prev.nextFollowUp) {
      out.nextFollowUp = new Date(now.getTime() + FOLLOW_UP_DAYS * 86400000)
    }
  }
  if (out.status === 'REPLIED') out.replied = true
  if (out.status === 'CALL_BOOKED') out.callBooked = true

  return out
}

export const DUPLICATE_LEAD_MESSAGE = 'A lead with this email address is already on your list.'
