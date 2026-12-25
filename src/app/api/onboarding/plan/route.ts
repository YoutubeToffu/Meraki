import { NextResponse } from 'next/server'
import { z } from 'zod'
import OpenAI from 'openai'
import { prisma } from '@/lib/prisma'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

// Created on use so the build does not need OPENAI_API_KEY
const getOpenAI = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const answersSchema = z.object({
  answers: z.object({
    companyName: z.string().optional(),
    industry: z.string().optional(),
    productCategory: z.string().optional(),
    launchAge: z.string().optional(),
    teamSize: z.string().optional(),
    productDescription: z.string().optional(),
    coreValuePromise: z.string().optional(),
    pricing: z.string().optional(),
    primaryCTA: z.string().optional(),
    targetRole: z.string().optional(),
    targetCompanyProfile: z.string().optional(),
    corePain: z.string().optional(),
    existingCustomers: z.string().optional(),
    currentAcquisition: z.string().optional(),
    whatWorked: z.string().optional(),
    inboundTraffic: z.string().optional(),
    customerGoal: z.string().optional(),
    revenueTarget: z.string().optional(),
    urgency: z.string().optional(),
    deadline: z.string().optional(),
    preferredChannels: z.string().optional(),
    channelsToAvoid: z.string().optional(),
    outreachOwner: z.string().optional(),
  }),
  rawTranscript: z.string().optional(),
})

// POST /api/onboarding/plan — Generate structured growth plan from collected answers
export async function POST(request: Request) {
  try {
    const session = await getRequiredSession('earlier')
    const orgId = (session.user as any).organizationId

    const body = await request.json()
    const { answers, rawTranscript } = answersSchema.parse(body)

    const systemPrompt = `You are a practical growth advisor for small and local businesses. Based on the owner's answers, write a clear plan to win more customers that a busy, non-technical owner can follow alone.

Use short, everyday words. Never use jargon such as ICP, funnel, CTA, KPI, wedge, demand channel or value proposition. Do not assume they sell software or sell to companies. Do not use emojis.

Use exactly these section headers, in this order:

## Your best customers
Who they are, where they are, what they need, and what makes them decide to buy.

## Your offer in one sentence
One simple sentence they could put on a sign or a website, under 30 words. Do not invent facts, reviews or numbers.

## Where to find customers this month
3-4 ways, best first. For each: why it suits this business and the first thing to do.

## What to set up in GrowZen AI
The 2-4 most useful features for this business and why. Choose only from: Leads, Lead Forms, Meetings, Email Outreach, Email Templates, Social Publishing, Content Intelligence, Analytics.

## Your first 30 days
Exactly 10 numbered steps. Each one is a single clear task with a time (Day 1-3, Day 4-7, Week 2, Week 3-4).

## Numbers to watch
A table with: What to count | Goal | By when. Use 4-5 rows with realistic goals for a business this size.

## What could go wrong
The 3 most likely problems for this business and how to avoid each.

Be specific to this business. Only suggest emailing people who asked about the business, past customers, or other businesses it could serve.`

    const userPrompt = `Here are the owner's answers:

Business: ${answers.companyName || 'Not provided'}
Industry: ${answers.industry || 'Not provided'}
What kind of business: ${answers.productCategory || 'Not provided'}
How long open: ${answers.launchAge || 'Not provided'}
Team Size: ${answers.teamSize || 'Not provided'}

What they offer: ${answers.productDescription || 'Not provided'}
What customers get: ${answers.coreValuePromise || 'Not provided'}
Prices / first step for customers: ${answers.pricing || 'Not provided'} / ${answers.primaryCTA || 'Not provided'}

Best customers: ${answers.targetRole || 'Not provided'}
More about those customers: ${answers.targetCompanyProfile || 'Not provided'}
Problem they solve: ${answers.corePain || 'Not provided'}
Existing Customers: ${answers.existingCustomers || 'None yet'}

How customers find them today: ${answers.currentAcquisition || 'None yet'}
What Has Worked: ${answers.whatWorked || 'Nothing tested yet'}
Enquiries they get now: ${answers.inboundTraffic || 'None'}

Goal: ${answers.customerGoal || 'Not provided'} customers
Revenue Target: ${answers.revenueTarget || 'Not provided'}
Urgency / Deadline: ${answers.urgency || 'Not provided'} / ${answers.deadline || 'None'}

Preferred ways to reach people: ${answers.preferredChannels || 'Not specified'}
Ways to avoid: ${answers.channelsToAvoid || 'None'}
Who handles replies: ${answers.outreachOwner || 'Not specified'}

${rawTranscript ? `\nFull conversation transcript for additional context:\n${rawTranscript}` : ''}`

    const completion = await getOpenAI().chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.6,
      max_tokens: 2000,
    })

    const generatedPlan = completion.choices[0]?.message?.content || ''

    // Persist to database (upsert so re-running overwrites)
    await prisma.onboardingSession.upsert({
      where: { organizationId: orgId },
      create: {
        organizationId: orgId,
        answers,
        generatedPlan,
        completedAt: new Date(),
      },
      update: {
        answers,
        generatedPlan,
        completedAt: new Date(),
        planVersion: { increment: 1 },
        updatedAt: new Date(),
      },
    })

    return NextResponse.json({ plan: generatedPlan })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('Onboarding plan error:', error)
    return NextResponse.json({ error: 'Plan generation failed' }, { status: 500 })
  }
}

// GET /api/onboarding/plan — Load saved plan for this org
export async function GET() {
  try {
    const session = await getRequiredSession('earlier')
    const orgId = (session.user as any).organizationId

    const saved = await prisma.onboardingSession.findUnique({
      where: { organizationId: orgId },
    })

    return NextResponse.json({ data: saved || null })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    console.error('Onboarding plan fetch error:', error)
    return NextResponse.json({ error: 'Failed to load plan' }, { status: 500 })
  }
}
