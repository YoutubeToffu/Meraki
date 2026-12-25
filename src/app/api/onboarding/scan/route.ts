import { NextResponse } from 'next/server'
import { z } from 'zod'
import OpenAI from 'openai'
import { getRequiredSession, handleAuthError } from '@/lib/auth-helpers'
import { readWebsite, WebsiteError } from '@/lib/website'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Created on use so the build does not need OPENAI_API_KEY
const getOpenAI = () => new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const INVALID_ADDRESS = 'That does not look like a website address. Try something like www.mybakery.com'

const scanSchema = z.object({
  // People type "www.mybakery.com", so add https:// when it is missing
  url: z
    .string()
    .trim()
    .transform((u) => (/^[a-z][a-z\d+.-]*:\/\//i.test(u) ? u : `https://${u}`))
    .pipe(
      z
        .string()
        .url(INVALID_ADDRESS)
        .refine((u) => /^https?:\/\/[^/?#]+\.[^/?#]+/i.test(u), INVALID_ADDRESS)
    ),
})

// POST /api/onboarding/scan — Fetch a URL and extract product information
export async function POST(request: Request) {
  try {
    await getRequiredSession('earlier')

    const body = await request.json()
    const { url } = scanSchema.parse(body)

    const { text } = await readWebsite(url)

    // Ask GPT-4o to extract structured product data
    const completion = await getOpenAI().chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.2,
      max_tokens: 800,
      messages: [
        {
          role: 'system',
          content: `You read a business's website and note what it offers. It may be any kind of business, such as a shop, a trade, a clinic, a restaurant or a software company. The content may be raw text or rendered markdown from a JavaScript-heavy site.

Extract the following fields from the page text. If a field cannot be confidently determined, return null for that field. Return ONLY valid JSON — no markdown, no explanation.

{
  "companyName": "Business name",
  "industry": "Type of business (e.g. Bakery, Plumbing, Dental clinic, Software)",
  "productCategory": "What they mainly sell (e.g. Cakes and bread, Emergency repairs)",
  "productDescription": "1-2 plain sentences on what the business offers",
  "coreValuePromise": "The main thing customers get (e.g. fresh bread every morning, same-day repairs)",
  "primaryCTA": "What the site asks visitors to do (e.g. Call now, Book online, Get a quote)",
  "targetRole": "Who the customers are (e.g. local families, homeowners, office managers)",
  "targetCompanyProfile": "More about those customers, such as their area or type of business",
  "corePain": "The problem or need that brings customers in",
  "launchAge": "How long the business has been open, if mentioned",
  "pricing": "Prices or how they charge, if mentioned"
}`,
        },
        {
          role: 'user',
          content: `Website URL: ${url}\n\nPage content:\n${text}`,
        },
      ],
    })

    const raw = completion.choices[0]?.message?.content || '{}'

    let extracted: Record<string, string | null>
    try {
      // Strip markdown code fences if model wrapped the JSON
      const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim()
      extracted = JSON.parse(cleaned)
    } catch {
      return NextResponse.json(
        { error: 'We could not work out what your business does from that page. Try your services page, or answer the questions instead.' },
        { status: 422 }
      )
    }

    // Remove null values so the UI can detect what was found
    const result = Object.fromEntries(
      Object.entries(extracted).filter(([, v]) => v !== null && v !== '')
    )

    return NextResponse.json({ data: result, scannedUrl: url })
  } catch (error) {
    try {
      return handleAuthError(error)
    } catch {}
    if (error instanceof WebsiteError) return NextResponse.json({ error: error.message }, { status: 422 })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('Scan error:', error)
    return NextResponse.json({ error: 'Scan failed' }, { status: 500 })
  }
}
