import { prisma } from '@/lib/prisma'
import { canEmailLead } from '@/lib/outreach-email'

// Starts sequences by themselves when something happens to a lead. What to look for is kept in
// Sequence.triggerConditions: { tag }, { status } or { score }. Without it nothing starts, so an
// unfinished sequence never emails everyone.

export type LeadState = { tags: string[]; status: string; score: number }

export type LeadEvent =
  | { type: 'FORM_SUBMISSION' }
  | { type: 'LEAD_CHANGED'; before: LeadState | null; after: LeadState }

type Conditions = { tag?: string; status?: string; score?: number }

const has = (tags: string[], tag: string) => tags.some((t) => t.trim().toLowerCase() === tag)

function matches(triggerType: string, raw: unknown, event: LeadEvent): boolean {
  if (event.type === 'FORM_SUBMISSION') return triggerType === 'FORM_SUBMISSION'
  const { before, after } = event
  const { tag, status, score } = (raw ?? {}) as Conditions
  if (triggerType === 'TAG_ADDED' && tag) {
    const wanted = tag.trim().toLowerCase()
    return has(after.tags, wanted) && !has(before?.tags ?? [], wanted)
  }
  if (triggerType === 'STAGE_CHANGED' && status) return after.status === status && before?.status !== status
  if (triggerType === 'SCORE_THRESHOLD' && typeof score === 'number') return after.score >= score && (before?.score ?? 0) < score
  return false
}

export async function startTriggeredSequences(organizationId: string, leadId: string, event: LeadEvent) {
  try {
    const sequences = await prisma.sequence.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        triggerType: { in: event.type === 'FORM_SUBMISSION' ? ['FORM_SUBMISSION'] : ['TAG_ADDED', 'STAGE_CHANGED', 'SCORE_THRESHOLD'] },
      },
      select: {
        id: true,
        name: true,
        triggerType: true,
        triggerConditions: true,
        steps: { orderBy: { order: 'asc' }, take: 1, select: { delayDays: true, delayHours: true } },
      },
    })
    const due = sequences.filter((s) => s.steps.length > 0 && matches(s.triggerType, s.triggerConditions, event))
    if (due.length === 0) return
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, organizationId },
      select: { doNotContact: true, status: true },
    })
    if (!lead || !canEmailLead(lead)) return

    for (const sequence of due) {
      const delay = sequence.steps[0].delayDays * 86_400_000 + sequence.steps[0].delayHours * 3_600_000
      const { count } = await prisma.sequenceEnrollment.createMany({
        data: [{ sequenceId: sequence.id, leadId, nextStepAt: new Date(Date.now() + delay) }],
        skipDuplicates: true, // each lead goes through a sequence once
      })
      if (count > 0) {
        await prisma.activity.create({
          data: { type: 'NOTE_ADDED', title: `Enrolled in sequence: ${sequence.name}`, leadId },
        })
      }
    }
  } catch (error) {
    // Saving the lead matters more than starting a sequence
    console.error(`Could not start sequences for lead ${leadId}:`, error)
  }
}
