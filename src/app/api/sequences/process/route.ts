import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import OpenAI from 'openai'
import { getOrgMailer, DAILY_LIMIT_MESSAGE, EMAIL_NOT_CONFIGURED_MESSAGE, type OrgMailer } from '@/lib/email-config'
import { getProcessorScope } from '@/lib/cron-auth'
import { shuffle } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const RUN_BUDGET_MS = 240 * 1000 // stop early enough to finish cleanly
const LOCK_TIMEOUT_MS = 10 * 60 * 1000 // must outlast maxDuration
const RETRY_DELAY_MS = 60 * 60 * 1000 // a failed step waits before the next try

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
// Created on use so the build does not need OPENAI_API_KEY
const getOpenAI = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// POST /api/sequences/process â€” Process pending sequence steps
// The scheduler (CRON_SECRET) runs every organization; a signed-in user runs their own.
export async function POST(request: Request) {
  try {
    const scope = await getProcessorScope(request)
    if (!scope) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!scope.scheduler) {
      return NextResponse.json(await processSequences(scope.organizationId))
    }

    // One organization at a time, so a large backlog in one cannot block the others
    const deadline = Date.now() + RUN_BUDGET_MS
    const due = await prisma.sequence.findMany({
      where: { status: 'ACTIVE', enrollments: { some: { status: 'ACTIVE', nextStepAt: { lte: new Date() } } } },
      select: { organizationId: true },
      distinct: ['organizationId'],
    })
    const totals = { organizations: 0, processed: 0, emailed: 0, skipped: 0, errors: 0 }
    for (const { organizationId } of shuffle(due)) {
      if (Date.now() > deadline) break
      try {
        const result = await processSequences(organizationId, deadline)
        totals.processed += result.processed
        totals.emailed += result.emailed
        totals.skipped += result.skipped
        totals.errors += result.errors
      } catch (error) {
        console.error(`Sequence processing failed for organization ${organizationId}:`, error)
        totals.errors++
      }
      totals.organizations++
    }
    return NextResponse.json(totals)
  } catch (error) {
    console.error('Sequence processor error:', error)
    return NextResponse.json({ error: 'Processor failed' }, { status: 500 })
  }
}

async function processSequences(organizationId: string, deadline = Date.now() + RUN_BUDGET_MS) {
  const now = new Date()
  const lockExpiry = new Date(now.getTime() - LOCK_TIMEOUT_MS)

  // === RACE CONDITION FIX ===
  // Claim enrollments by setting lockedAt atomically.
  // Only grab rows that are unlocked or have an expired lock.
  const claimed = await prisma.$executeRaw`
    UPDATE "SequenceEnrollment"
    SET "lockedAt" = ${now}
    WHERE id IN (
      SELECT id FROM "SequenceEnrollment"
      WHERE status = 'ACTIVE'
        AND "sequenceId" IN (SELECT id FROM "Sequence" WHERE status = 'ACTIVE' AND "organizationId" = ${organizationId})
        AND "nextStepAt" <= ${now}
        AND ("lockedAt" IS NULL OR "lockedAt" < ${lockExpiry})
      ORDER BY "nextStepAt"
      LIMIT 50
      FOR UPDATE SKIP LOCKED
    )
  `

  if (claimed === 0) {
    return { message: 'No pending steps', processed: 0, emailed: 0, skipped: 0, errors: 0, details: [] }
  }

  // Fetch the enrollments we just locked
  const dueEnrollments = await prisma.sequenceEnrollment.findMany({
    where: {
      status: 'ACTIVE',
      lockedAt: now,
      sequence: { organizationId },
    },
    include: {
      sequence: {
        include: {
          steps: { orderBy: { order: 'asc' } },
        },
      },
      lead: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          company: true,
          jobTitle: true,
          status: true,
          organizationId: true,
          doNotContact: true,
        },
      },
    },
  })

  let processed = 0
  let emailed = 0
  let skipped = 0
  let errors = 0
  const details: { enrollmentId: string; action: string; error?: string }[] = []

  // Pre-load templates to avoid N+1
  const templateIds = dueEnrollments
    .flatMap((e) => e.sequence.steps.map((s) => s.templateId))
    .filter((id): id is string => !!id)
  const templates = templateIds.length > 0
    ? await prisma.emailTemplate.findMany({ where: { id: { in: Array.from(new Set(templateIds)) } } })
    : []
  const templateMap = new Map(templates.map((t) => [t.id, t]))

  // Check daily send count per sequence for throttling
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const sequenceIds = Array.from(new Set(dueEnrollments.map((e) => e.sequenceId)))
  const dailyCounts = new Map<string, number>()
  const mailers = new Map<string, OrgMailer | null>()
  const getMailer = async (orgId: string) => {
    if (!mailers.has(orgId)) mailers.set(orgId, await getOrgMailer(orgId))
    return mailers.get(orgId) ?? null
  }
  for (const seqId of sequenceIds) {
    const count = await prisma.email.count({
      where: {
        sequenceEnrollmentId: { not: null },
        sentAt: { gte: todayStart },
        lead: {
          sequenceEnrollments: { some: { sequenceId: seqId } },
        },
      },
    })
    dailyCounts.set(seqId, count)
  }

  for (const enrollment of dueEnrollments) {
    // Out of time: release the rest for the next run
    if (Date.now() > deadline) {
      await prisma.sequenceEnrollment.updateMany({
        where: { id: enrollment.id, lockedAt: now },
        data: { lockedAt: null },
      })
      continue
    }

    const { sequence, lead } = enrollment
    const steps = sequence.steps
    const currentStepIndex = enrollment.currentStep

    // === UNSUBSCRIBE CHECK ===
    if (lead.status === 'UNSUBSCRIBED') {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: { status: 'UNSUBSCRIBED', nextStepAt: null, lockedAt: null },
      })
      details.push({ enrollmentId: enrollment.id, action: 'unsubscribed_skip' })
      skipped++
      continue
    }

    // === DO NOT CONTACT FILTER ===
    if ((lead as any).doNotContact === true) {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: { status: 'COMPLETED', completedAt: now, nextStepAt: null, lockedAt: null },
      })
      details.push({ enrollmentId: enrollment.id, action: 'do_not_contact_skip' })
      skipped++
      continue
    }

    // === REPLY CHECK ===
    if (sequence.exitOnReply) {
      const replied = await prisma.email.findFirst({
        where: { leadId: lead.id, repliedAt: { not: null } },
        select: { id: true },
      })
      if (replied) {
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: { status: 'COMPLETED', completedAt: now, nextStepAt: null, lockedAt: null },
        })
        details.push({ enrollmentId: enrollment.id, action: 'replied_stop' })
        skipped++
        continue
      }
    }

    // === BOUNCED LEAD FILTER ===
    // If the last email to this lead bounced, stop emailing them
    const lastBounce = await prisma.email.findFirst({
      where: { leadId: lead.id, status: 'BOUNCED' },
      orderBy: { createdAt: 'desc' },
    })
    if (lastBounce) {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: { status: 'BOUNCED', nextStepAt: null, lockedAt: null },
      })
      details.push({ enrollmentId: enrollment.id, action: 'bounced_skip' })
      skipped++
      continue
    }

    const step = steps[currentStepIndex]
    if (!step) {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: { status: 'COMPLETED', completedAt: now, nextStepAt: null, lockedAt: null },
      })
      details.push({ enrollmentId: enrollment.id, action: 'completed' })
      processed++
      continue
    }

    // === SENDING WINDOW CHECK ===
    if (step.type === 'EMAIL' && sequence.sendWindowStart != null && sequence.sendWindowEnd != null) {
      const tz = sequence.sendTimezone || 'UTC'
      let currentHour: number
      let currentDay: number
      try {
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hour: 'numeric',
          hour12: false,
        })
        const dayFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          weekday: 'short',
        })
        currentHour = parseInt(formatter.format(now))
        const dayStr = dayFormatter.format(now)
        const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
        currentDay = dayMap[dayStr] ?? new Date().getDay()
      } catch {
        currentHour = now.getUTCHours()
        currentDay = now.getUTCDay()
      }

      const inWindow = currentHour >= sequence.sendWindowStart && currentHour < sequence.sendWindowEnd
      const isAllowedDay = sequence.sendDays.includes(currentDay)

      if (!inWindow || !isAllowedDay) {
        // Defer â€” unlock and don't advance
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: { lockedAt: null },
        })
        details.push({ enrollmentId: enrollment.id, action: 'deferred_window' })
        skipped++
        continue
      }
    }

    // === DAILY THROTTLE CHECK ===
    if (step.type === 'EMAIL') {
      const todaySent = dailyCounts.get(sequence.id) || 0
      if (todaySent >= sequence.dailySendLimit) {
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: { lockedAt: null },
        })
        details.push({ enrollmentId: enrollment.id, action: 'throttled' })
        skipped++
        continue
      }
    }

    try {
      if (step.type === 'EMAIL') {
        // Each tenant sends with its own Resend key and from address
        if (lead.organizationId !== sequence.organizationId) {
          await prisma.sequenceEnrollment.update({
            where: { id: enrollment.id },
            data: { status: 'PAUSED', nextStepAt: null, lockedAt: null },
          })
          details.push({ enrollmentId: enrollment.id, action: 'org_mismatch_skip' })
          skipped++
          continue
        }
        const mailer = await getMailer(sequence.organizationId)
        if (!mailer) {
          await prisma.sequenceEnrollment.update({
            where: { id: enrollment.id },
            data: { lockedAt: null },
          })
          details.push({ enrollmentId: enrollment.id, action: 'email_not_configured', error: EMAIL_NOT_CONFIGURED_MESSAGE })
          skipped++
          continue
        }

        // Stop before writing an AI email that could not be sent today
        if ((await mailer.remainingToday()) === 0) {
          await prisma.sequenceEnrollment.update({
            where: { id: enrollment.id },
            data: { lockedAt: null, nextStepAt: new Date(now.getTime() + RETRY_DELAY_MS) },
          })
          details.push({ enrollmentId: enrollment.id, action: 'throttled', error: DAILY_LIMIT_MESSAGE })
          skipped++
          continue
        }

        let subject = step.subject || ''
        let body = step.body || ''

        if (step.templateId) {
          const template = templateMap.get(step.templateId)
          if (template) {
            subject = template.subject
            body = template.body
          }
        }

        // === AI AUTO-GENERATE ===
        // If useAiPersonalization is enabled and no subject/body, generate via GPT-4o
        if (step.useAiPersonalization && (!subject || !body)) {
          try {
            const generated = await generateAiEmail(
              lead,
              sequence.name,
              currentStepIndex,
              steps.length,
              step.aiPrompt || undefined,
            )
            subject = generated.subject
            body = generated.body
          } catch (aiErr) {
            console.error(`AI generation failed for enrollment ${enrollment.id}:`, aiErr)
            details.push({
              enrollmentId: enrollment.id,
              action: 'ai_generation_failed',
              error: aiErr instanceof Error ? aiErr.message : 'AI generation failed',
            })
            errors++
            await prisma.sequenceEnrollment.update({
              where: { id: enrollment.id },
              data: { lockedAt: null, nextStepAt: new Date(now.getTime() + RETRY_DELAY_MS) },
            })
            continue
          }
        }

        if (!subject || !body) {
          details.push({
            enrollmentId: enrollment.id,
            action: 'skipped',
            error: 'Email step missing subject or body',
          })
        } else {
          const personalizedSubject = personalize(subject, lead)
          let personalizedBody = personalize(body, lead)

          // === SANITIZE HTML ===
          personalizedBody = sanitizeHtml(personalizedBody)

          // Generate tracking ID for this email
          const trackingId = generateTrackingId()

          // === ADD TRACKING PIXEL + UNSUBSCRIBE LINK ===
          const trackingPixel = `<img src="${appUrl}/api/track/open/${trackingId}" width="1" height="1" style="display:none" alt="" />`
          const unsubscribeLink = `${appUrl}/api/unsubscribe/${trackingId}`

          // Wrap links for click tracking
          const bodyWithTracking = wrapLinks(personalizedBody, trackingId)

          const htmlBody = bodyWithTracking.replace(/\n/g, '<br>')
            + trackingPixel
            + `<br><p style="font-size:11px;color:#999;margin-top:20px;">If you no longer wish to receive these emails, <a href="${unsubscribeLink}" style="color:#999;">unsubscribe here</a>.</p>`

          const { data: sendData, error: sendError } = await mailer.client.emails.send({
            from: mailer.from,
            to: lead.email,
            subject: personalizedSubject,
            html: htmlBody,
            headers: {
              'List-Unsubscribe': `<${unsubscribeLink}>`,
            },
          })

          if (sendError) {
            details.push({ enrollmentId: enrollment.id, action: 'email_failed', error: sendError.message })
            errors++
            // Unlock and retry later
            await prisma.sequenceEnrollment.update({
              where: { id: enrollment.id },
              data: { lockedAt: null, nextStepAt: new Date(now.getTime() + RETRY_DELAY_MS) },
            })
            continue
          }

          // Create Email record with tracking + sequence link
          await prisma.email.create({
            data: {
              subject: personalizedSubject,
              body: personalizedBody,
              status: 'SENT',
              sentAt: now,
              leadId: lead.id,
              trackingId,
              messageId: sendData?.id || null,
              sequenceEnrollmentId: enrollment.id,
            },
          })

          await prisma.activity.create({
            data: {
              type: 'EMAIL_SENT',
              title: `Sequence email: ${personalizedSubject}`,
              description: `Step ${currentStepIndex + 1} of "${sequence.name}"`,
              leadId: lead.id,
            },
          })

          await prisma.lead.update({
            where: { id: lead.id },
            data: { lastContactedAt: now, ...(lead.status === 'NEW' ? { status: 'DM_SENT' } : {}) },
          })

          // Increment daily count
          dailyCounts.set(sequence.id, (dailyCounts.get(sequence.id) || 0) + 1)

          emailed++
          details.push({ enrollmentId: enrollment.id, action: 'email_sent' })
        }
      } else if (step.type === 'WAIT') {
        details.push({ enrollmentId: enrollment.id, action: 'wait_completed' })
      } else if (step.type === 'TASK') {
        await prisma.activity.create({
          data: {
            type: 'NOTE_ADDED',
            title: step.taskTitle || `Task from sequence "${sequence.name}"`,
            description: step.taskDescription || `Step ${currentStepIndex + 1}`,
            leadId: lead.id,
          },
        })
        details.push({ enrollmentId: enrollment.id, action: 'task_created' })
      } else if (step.type === 'LINKEDIN') {
        await prisma.activity.create({
          data: {
            type: 'LINKEDIN_MESSAGE',
            title: `LinkedIn ${step.linkedinAction?.toLowerCase() || 'action'}: ${sequence.name}`,
            description: step.linkedinMessage || `Step ${currentStepIndex + 1}`,
            leadId: lead.id,
          },
        })
        details.push({ enrollmentId: enrollment.id, action: 'linkedin_logged' })
      } else if (step.type === 'CONDITION') {
        // === CONDITIONAL BRANCHING ===
        const conditionMet = await evaluateCondition(
          step as any,
          lead,
          enrollment,
        )
        const gotoStep = conditionMet
          ? (step as any).trueGotoStep
          : (step as any).falseGotoStep

        if (gotoStep != null) {
          // Jump to specified step order
          const targetIndex = steps.findIndex((s) => s.order === gotoStep)
          if (targetIndex >= 0) {
            const targetStep = steps[targetIndex]
            const delayMs = (targetStep.delayDays * 24 * 60 * 60 * 1000) + (targetStep.delayHours * 60 * 60 * 1000)
            await prisma.sequenceEnrollment.update({
              where: { id: enrollment.id },
              data: {
                currentStep: targetIndex,
                nextStepAt: delayMs > 0 ? new Date(now.getTime() + delayMs) : now,
                lockedAt: null,
              },
            })
            details.push({
              enrollmentId: enrollment.id,
              action: `condition_${conditionMet ? 'true' : 'false'}_goto_${gotoStep}`,
            })
            processed++
            continue // skip normal advance logic
          }
        }
        // If no goto specified or target not found, fall through to normal advance
        details.push({
          enrollmentId: enrollment.id,
          action: `condition_${conditionMet ? 'true' : 'false'}_next`,
        })
      }

      // Advance to next step
      const nextStepIndex = currentStepIndex + 1
      if (nextStepIndex >= steps.length) {
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: { status: 'COMPLETED', completedAt: now, currentStep: nextStepIndex, nextStepAt: null, lockedAt: null },
        })
      } else {
        const nextStep = steps[nextStepIndex]
        const delayMs = (nextStep.delayDays * 24 * 60 * 60 * 1000) + (nextStep.delayHours * 60 * 60 * 1000)
        const nextStepAt = new Date(now.getTime() + Math.max(delayMs, 0))
        await prisma.sequenceEnrollment.update({
          where: { id: enrollment.id },
          data: { currentStep: nextStepIndex, nextStepAt: delayMs > 0 ? nextStepAt : now, lockedAt: null },
        })
      }

      processed++
    } catch (err) {
      console.error(`Error processing enrollment ${enrollment.id}:`, err)
      details.push({ enrollmentId: enrollment.id, action: 'error', error: err instanceof Error ? err.message : 'Unknown error' })
      errors++
      // Unlock on error
      await prisma.sequenceEnrollment.update({
        where: { id: enrollment.id },
        data: { lockedAt: null, nextStepAt: new Date(now.getTime() + RETRY_DELAY_MS) },
      }).catch(() => {})
    }
  }

  return {
    message: `Processed ${processed}, sent ${emailed} email(s), skipped ${skipped}, ${errors} error(s)`,
    processed,
    emailed,
    skipped,
    errors,
    details,
  }
}

// === PERSONALIZATION WITH FALLBACKS ===
// Supports {{variable}} and {{variable | fallback}}
function personalize(text: string, lead: {
  firstName: string | null
  lastName: string | null
  email: string
  company: string | null
  jobTitle: string | null
}): string {
  const vars: Record<string, string> = {
    firstname: lead.firstName || '',
    lastname: lead.lastName || '',
    email: lead.email,
    company: lead.company || '',
    jobtitle: lead.jobTitle || '',
    fullname: `${lead.firstName || ''} ${lead.lastName || ''}`.trim(),
  }

  // Handle {{var | fallback}} syntax
  return text.replace(/\{\{(\w+)(?:\s*\|\s*([^}]+))?\}\}/gi, (_, varName, fallback) => {
    const value = vars[varName.toLowerCase()]
    if (value) return value
    if (fallback) return fallback.trim()
    return ''
  })
}

// === HTML SANITIZATION ===
function sanitizeHtml(text: string): string {
  // Strip dangerous tags but keep safe formatting
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, '')
    .replace(/\bon\w+\s*=/gi, 'data-blocked=')
    .replace(/javascript:/gi, 'blocked:')
}

// === LINK WRAPPING FOR CLICK TRACKING ===
function wrapLinks(html: string, trackingId: string): string {
  // Match href="..." in anchor tags, skip unsubscribe and tracking URLs
  return html.replace(
    /href=["'](https?:\/\/[^"']+)["']/gi,
    (match, url) => {
      // Don't wrap our own tracking/unsubscribe URLs
      if (url.includes('/api/track/') || url.includes('/api/unsubscribe/')) {
        return match
      }
      const trackUrl = `${appUrl}/api/track/click/${trackingId}?url=${encodeURIComponent(url)}`
      return `href="${trackUrl}"`
    }
  )
}

function generateTrackingId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let id = ''
  for (let i = 0; i < 24; i++) {
    id += chars[Math.floor(Math.random() * chars.length)]
  }
  return id
}

// === CONDITION EVALUATION ENGINE ===
// Checks lead activity data to determine if a condition step passes
async function evaluateCondition(
  step: { conditionType?: string | null; conditionValue?: string | null },
  lead: { id: string; email: string; score?: number; tags?: string[]; status?: string },
  enrollment: { id: string; sequenceId: string; currentStep: number },
): Promise<boolean> {
  const conditionType = (step.conditionType || '').toUpperCase()

  switch (conditionType) {
    case 'EMAIL_OPENED': {
      // Did the lead open the most recent sequence email?
      const lastEmail = await prisma.email.findFirst({
        where: { leadId: lead.id, sequenceEnrollmentId: enrollment.id },
        orderBy: { createdAt: 'desc' },
      })
      return lastEmail?.openedAt != null
    }
    case 'EMAIL_CLICKED': {
      const lastEmail = await prisma.email.findFirst({
        where: { leadId: lead.id, sequenceEnrollmentId: enrollment.id },
        orderBy: { createdAt: 'desc' },
      })
      return lastEmail?.clickedAt != null
    }
    case 'EMAIL_REPLIED': {
      const lastEmail = await prisma.email.findFirst({
        where: { leadId: lead.id, sequenceEnrollmentId: enrollment.id },
        orderBy: { createdAt: 'desc' },
      })
      return lastEmail?.repliedAt != null
    }
    case 'SCORE_ABOVE': {
      const threshold = parseInt(step.conditionValue || '0', 10)
      const freshLead = await prisma.lead.findUnique({
        where: { id: lead.id },
        select: { score: true },
      })
      return (freshLead?.score || 0) > threshold
    }
    case 'HAS_TAG': {
      const tag = (step.conditionValue || '').toLowerCase()
      const freshLead = await prisma.lead.findUnique({
        where: { id: lead.id },
        select: { tags: true },
      })
      return (freshLead?.tags || []).some((t) => t.toLowerCase() === tag)
    }
    case 'STATUS_IS': {
      const freshLead = await prisma.lead.findUnique({
        where: { id: lead.id },
        select: { status: true },
      })
      return freshLead?.status === (step.conditionValue || '').toUpperCase()
    }
    default:
      // Unknown condition â†’ treat as true (continue)
      return true
  }
}

// === AI EMAIL GENERATION ===
// Generates a personalized cold email or follow-up using GPT-4o
async function generateAiEmail(
  lead: {
    firstName: string | null
    lastName: string | null
    email: string
    company: string | null
    jobTitle: string | null
  },
  sequenceName: string,
  stepIndex: number,
  totalSteps: number,
  customPrompt?: string,
): Promise<{ subject: string; body: string }> {
  const isFirstEmail = stepIndex === 0
  const isLastEmail = stepIndex === totalSteps - 1
  const followUpNumber = stepIndex // 0-based: step 0 = initial, step 1+ = follow-ups

  const systemPrompt = `You are an expert cold email copywriter. Write highly personalized, concise business emails.

Rules:
- Keep emails short (3-5 sentences for the body)
- Be conversational and human â€” no corporate jargon
- Include a clear, soft call-to-action
- Never use generic openings like "I hope this email finds you well"
- Reference the lead's company and role naturally
- Do NOT include the sender's name/signature â€” that's added automatically
- Respond in valid JSON format: {"subject": "...", "body": "..."}`

  let userPrompt = ''

  if (isFirstEmail) {
    userPrompt = `Write an initial cold outreach email.

Lead: ${lead.firstName || 'there'} ${lead.lastName || ''}
Title: ${lead.jobTitle || 'Unknown'}
Company: ${lead.company || 'Unknown'}
Sequence: ${sequenceName}`
  } else if (isLastEmail) {
    userPrompt = `Write a final breakup email (follow-up #${followUpNumber}). This is the last email in the sequence, so keep it brief, friendly, and give them an easy way to say "not interested."

Lead: ${lead.firstName || 'there'} ${lead.lastName || ''}
Title: ${lead.jobTitle || 'Unknown'}
Company: ${lead.company || 'Unknown'}
Sequence: ${sequenceName}`
  } else {
    userPrompt = `Write follow-up email #${followUpNumber}. Reference that you reached out before but don't be pushy. Add new value or a different angle.

Lead: ${lead.firstName || 'there'} ${lead.lastName || ''}
Title: ${lead.jobTitle || 'Unknown'}
Company: ${lead.company || 'Unknown'}
Sequence: ${sequenceName}`
  }

  if (customPrompt) {
    userPrompt += `\n\nAdditional context from the user:\n${customPrompt}`
  }

  const completion = await getOpenAI().chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.7,
    max_tokens: 500,
    response_format: { type: 'json_object' },
  })

  const raw = completion.choices[0]?.message?.content || '{}'
  const parsed = JSON.parse(raw)

  if (!parsed.subject || !parsed.body) {
    throw new Error('AI returned incomplete email (missing subject or body)')
  }

  return { subject: parsed.subject, body: parsed.body }
}
