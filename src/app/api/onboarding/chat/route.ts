import { NextResponse } from 'next/server'
import { z } from 'zod'
import OpenAI from 'openai'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'

export const dynamic = 'force-dynamic'

// Created on use so the build does not need OPENAI_API_KEY
const getOpenAI = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const chatSchema = z.object({
  stage: z.enum([
    'company_basics',
    'product_offer',
    'target_customer',
    'funnel_state',
    'goal_timeline',
    'channel_preferences',
  ]),
  userMessage: z.string().min(1).max(2000),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
})

const STYLE = `You are a friendly growth advisor inside GrowZen AI, helping the owner of a small or local business (for example a bakery, a plumber, a salon, a clinic or an agency).
Use short, everyday words. Never use marketing or software jargon such as ICP, funnel, CTA, value proposition, go-to-market or acquisition. Do not assume they sell software or sell to companies.
Ask one or two questions at a time, react warmly to what they said, and keep replies under 60 words.`

const STAGE_PROMPTS: Record<string, string> = {
  company_basics: `${STYLE}

Learn about the business: its name, what kind of business it is, where it is, how long it has been open and how many people work there. When you know enough, say: "Great, I have a good picture of your business. Press Continue and we'll talk about what you offer."`,

  product_offer: `${STYLE}

Learn what they sell: their main products or services, why customers choose them, roughly what they charge, and what they want a new customer to do first (call, book, visit or ask for a quote). When you know enough, say: "Perfect. Press Continue and we'll talk about your customers."`,

  target_customer: `${STYLE}

Learn who their best customers are: what kind of people or businesses they are, where they are, what problem or need brings them in, and whether they have regulars. When you know enough, say: "Got it. Press Continue and we'll look at how customers find you today."`,

  funnel_state: `${STYLE}

Learn how customers find them today: word of mouth, Google, social media, walk-ins or ads. Ask what has worked, what hasn't, and whether they get enquiries they don't manage to follow up. When you know enough, say: "That's clear. Press Continue and we'll set your goals."`,

  goal_timeline: `${STYLE}

Learn what they want: how many new customers or bookings in the next one to three months, any income goal, and whether a date or season matters. When you know enough, say: "Almost there. Press Continue for the last question."`,

  channel_preferences: `${STYLE}

Learn how they like to reach people: email, social media, Google, referrals or ads. Ask if there is anything they want to avoid and who will look after replies. When you know enough, say: "I have everything I need. Press Continue to create your plan."`,
}

// POST /api/onboarding/chat — Single-turn conversational question flow
export async function POST(request: Request) {
  try {
    await getRequiredSession('earlier')

    const body = await request.json()
    const { stage, userMessage, conversationHistory } = chatSchema.parse(body)

    const systemPrompt = STAGE_PROMPTS[stage]

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user', content: userMessage },
    ]

    const completion = await getOpenAI().chat.completions.create({
      model: 'gpt-4o',
      messages,
      temperature: 0.7,
      max_tokens: 300,
    })

    const reply = completion.choices[0]?.message?.content || 'Tell me more about that.'

    return NextResponse.json({ reply, stage })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('Onboarding chat error:', error)
    return NextResponse.json({ error: 'Chat failed' }, { status: 500 })
  }
}
