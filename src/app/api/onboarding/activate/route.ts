import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import OpenAI from 'openai'
import { isAutomaticSendingOn } from '@/lib/cron-auth'

export const dynamic = 'force-dynamic'

// Created on use so the build does not need OPENAI_API_KEY
const getOpenAI = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// POST /api/onboarding/activate
// Reads the saved growth plan + answers, calls GPT-4o to generate a full agent
// configuration, then creates an AiCampaign and a multi-step Sequence with
// AI-written email copy. Idempotent â€” returns 409 if already activated.
export async function POST(_request: Request) {
  try {
    const session = await getRequiredSession()
    const orgId = (session.user as any).organizationId

    // â”€â”€ Load saved plan â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const onboarding = await prisma.onboardingSession.findUnique({
      where: { organizationId: orgId },
      include: { organization: true },
    })

    if (!onboarding?.generatedPlan) {
      return NextResponse.json(
        { error: 'Create your growth plan first.' },
        { status: 400 },
      )
    }

    if (onboarding.activatedAt) {
      return NextResponse.json(
        {
          error: 'Your emails are already written.',
          agents: onboarding.agentManifest,
        },
        { status: 409 },
      )
    }

    const answers = (onboarding.answers as Record<string, string>) ?? {}
    const plan = onboarding.generatedPlan

    const companyName = answers.companyName || onboarding.organization.name
    const productDescription = answers.productDescription ?? ''
    const coreValuePromise = answers.coreValuePromise ?? ''
    const targetRole = answers.targetRole ?? ''
    const targetCompanyProfile = answers.targetCompanyProfile ?? ''
    const corePain = answers.corePain ?? ''
    const pricing = answers.pricing ?? ''
    const preferredChannels = answers.preferredChannels ?? 'email'
    const customerGoal = answers.customerGoal ?? ''

    // â”€â”€ GPT-4o: generate full agent suite config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const completion = await getOpenAI().chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.6,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You help small and local businesses win customers by email.

Given a business's growth plan and details, write an email campaign and a follow-up email series they can use.
The people receiving these emails are the business's own leads: people who asked about its services, past customers, or other businesses it could serve. Adapt to whichever fits this business. Do not assume it is a software company.

Return a valid JSON object with this exact shape:
{
  "aiCampaign": {
    "name": "short campaign name (max 60 chars)",
    "goal": "Specific, measurable goal this campaign achieves (2-3 sentences)",
    "context": "Full context paragraph the AI writer uses to craft each email. Include: what the business offers, the problem it solves, who its best customers are, why people choose it, and what the reader should do next.",
    "targetAudience": "One-line description of who to target",
    "tone": "friendly",
    "maxEmails": 6,
    "dailyLimit": 25
  },
  "sequence": {
    "name": "plain name for the email series, e.g. New enquiry follow-up",
    "description": "What this sequence achieves",
    "steps": [
      {
        "order": 1,
        "type": "EMAIL",
        "delayDays": 0,
        "subject": "email subject",
        "body": "email body (plain text, NO HTML, 3-4 sentences max, conversational)",
        "useAiPersonalization": true,
        "aiPrompt": "Brief instruction for AI to hyper-personalize this step for the specific lead"
      }
    ]
  }
}

Write exactly 5 emails on this schedule:
- Email 1 (day 0): Friendly introduction. Mention the problem the business solves in sentence 1. One easy next step (reply, call or book).
- Email 2 (day 3): One concrete benefit the customer gets. Different angle from email 1.
- Email 3 (day 7): Why people trust this business. Use only facts given to you; never invent reviews, numbers or customers.
- Email 4 (day 12): A different reason to act, such as timing, season, cost of waiting or convenience.
- Email 5 (day 18): Short goodbye (2 sentences). Polite, leaves the door open.

Rules:
- ALL email bodies must be plain text, 3-4 sentences MAX, no lists, no bullets, no HTML
- Use everyday words. No marketing or software jargon.
- Each subject line must be unique, under 50 characters, with no spam words
- You may use {{firstName}}. Use {{company}} and {{jobTitle}} only if this business sells to other businesses
- The aiPrompt for each step should give the AI 1-2 specific personalisation instructions
- Do NOT use generic filler. Make every line specific to this business and its customers.`,
        },
        {
          role: 'user',
          content: `COMPANY: ${companyName}
WHAT THEY OFFER: ${productDescription}
WHAT CUSTOMERS GET: ${coreValuePromise}
BEST CUSTOMERS: ${targetRole}
MORE ABOUT THOSE CUSTOMERS: ${targetCompanyProfile}
PROBLEM SOLVED: ${corePain}
PRICING: ${pricing}
PREFERRED CHANNELS: ${preferredChannels}
CUSTOMER GOAL: ${customerGoal}

GROWTH PLAN (excerpt):
${plan.slice(0, 3500)}`,
        },
      ],
    })

    let config: {
      aiCampaign: {
        name: string
        goal: string
        context: string
        targetAudience: string
        tone: string
        maxEmails: number
        dailyLimit: number
      }
      sequence: {
        name: string
        description: string
        steps: Array<{
          order: number
          type: string
          delayDays: number
          subject: string
          body: string
          useAiPersonalization: boolean
          aiPrompt: string
        }>
      }
    }

    try {
      config = JSON.parse(completion.choices[0].message.content ?? '{}')
    } catch {
      return NextResponse.json(
        { error: 'The AI reply could not be read. Please try again.' },
        { status: 500 },
      )
    }

    const { aiCampaign: campaignConfig, sequence: sequenceConfig } = config

    if (!campaignConfig?.goal || !sequenceConfig?.steps?.length) {
      return NextResponse.json(
        { error: 'The AI reply was incomplete. Please try again.' },
        { status: 500 },
      )
    }

    // â”€â”€ Create AiCampaign â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const aiCampaign = await prisma.aiCampaign.create({
      data: {
        name: campaignConfig.name,
        goal: campaignConfig.goal,
        context: campaignConfig.context,
        targetAudience: campaignConfig.targetAudience,
        tone: campaignConfig.tone ?? 'friendly',
        maxEmails: Math.min(Math.max(campaignConfig.maxEmails ?? 6, 1), 15),
        dailyLimit: Math.min(Math.max(campaignConfig.dailyLimit ?? 25, 1), 200),
        sendWindowStart: 9,
        sendWindowEnd: 17,
        sendTimezone: 'America/New_York',
        sendDays: [1, 2, 3, 4, 5],
        organizationId: orgId,
        learnings: {
          totalSent: 0,
          totalOpened: 0,
          totalReplied: 0,
          totalBounced: 0,
          bestSubjects: [],
          bestAngles: [],
          avoidAngles: [],
        },
      },
    })

    // â”€â”€ Create Sequence with steps â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const sequence = await prisma.sequence.create({
      data: {
        name: sequenceConfig.name,
        description: sequenceConfig.description,
        status: 'ACTIVE',
        triggerType: 'MANUAL',
        exitOnReply: true,
        exitOnMeeting: true,
        sendWindowStart: 9,
        sendWindowEnd: 17,
        sendTimezone: 'America/New_York',
        sendDays: [1, 2, 3, 4, 5],
        dailySendLimit: 50,
        organizationId: orgId,
        steps: {
          create: sequenceConfig.steps.map((step, idx) => ({
            order: step.order ?? idx + 1,
            type: (step.type as any) ?? 'EMAIL',
            delayDays: step.delayDays ?? 0,
            delayHours: 0,
            subject: step.subject,
            body: step.body,
            useAiPersonalization: step.useAiPersonalization ?? true,
            aiPrompt: step.aiPrompt,
          })),
        },
      },
    })

    // â”€â”€ Persist activation manifest â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const manifest = {
      aiCampaignId: aiCampaign.id,
      aiCampaignName: aiCampaign.name,
      sequenceId: sequence.id,
      sequenceName: sequence.name,
      stepCount: sequenceConfig.steps.length,
      createdAt: new Date().toISOString(),
    }

    await prisma.onboardingSession.update({
      where: { organizationId: orgId },
      data: {
        activatedAt: new Date(),
        agentManifest: manifest,
      },
    })

    return NextResponse.json({
      message: 'Your emails are written',
      agents: {
        aiCampaign: { id: aiCampaign.id, name: aiCampaign.name },
        sequence: { id: sequence.id, name: sequence.name, steps: sequenceConfig.steps.length },
      },
    })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    console.error('[activate] Error:', error)
    return NextResponse.json({ error: 'We could not write your emails. Please try again.' }, { status: 500 })
  }
}

// GET /api/onboarding/activate â€” Check activation status
export async function GET(_request: Request) {
  try {
    const session = await getRequiredSession()
    const orgId = (session.user as any).organizationId

    const onboarding = await prisma.onboardingSession.findUnique({
      where: { organizationId: orgId },
      select: { activatedAt: true, agentManifest: true },
    })

    // What still has to happen before any email goes out
    const sequenceId = (onboarding?.agentManifest as { sequenceId?: string } | null)?.sequenceId
    const [emailConfig, leadCount, enrolledCount] = await Promise.all([
      prisma.emailConfig.findUnique({ where: { organizationId: orgId }, select: { id: true } }),
      prisma.lead.count({ where: { organizationId: orgId } }),
      sequenceId
        ? prisma.sequenceEnrollment.count({ where: { sequenceId, sequence: { organizationId: orgId } } })
        : 0,
    ])
    const setup = {
      emailConnected: !!emailConfig,
      leadCount,
      enrolledCount,
      automaticSending: isAutomaticSendingOn(),
    }

    if (!onboarding) {
      return NextResponse.json({ activated: false, agents: null, setup })
    }

    return NextResponse.json({
      activated: !!onboarding.activatedAt,
      activatedAt: onboarding.activatedAt,
      agents: onboarding.agentManifest,
      setup,
    })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    return NextResponse.json({ error: 'Failed to check activation status' }, { status: 500 })
  }
}
