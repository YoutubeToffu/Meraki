import OpenAI from 'openai'
import type { Response, ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses'
import type { BusinessProfile } from '@prisma/client'
import { getOpenAI } from '@/lib/social/ai'
import { PlannerError } from '@/lib/planner/service'
import { questionsFor, readAnswer, type Question } from '@/lib/visibility/answers'
import type { AiAnswer, AiResult, Source } from '@/lib/visibility/types'

// Asks OpenAI, the company behind ChatGPT, with web search on. Each question costs about 3 cents.
const MODEL = process.env.OPENAI_SEARCH_MODEL || 'gpt-6.1-terra'
const OLDER_MODEL = 'gpt-4o' // the rest of the app uses it, so every key that works here can use it

async function ask(q: Question, profile: BusinessProfile): Promise<AiAnswer> {
  const request = (model: string): Promise<Response> => {
    // max_tool_calls caps the paid searches. This version of the OpenAI package does not list it yet.
    const body: ResponseCreateParamsNonStreaming & { max_tool_calls: number } = {
      model,
      instructions: 'Search the web, then answer in at most 120 words.',
      input: q.question,
      tools: [{ type: 'web_search', user_location: { type: 'approximate', timezone: profile.timezone } }],
      tool_choice: 'required',
      max_tool_calls: 2,
      ...(model === OLDER_MODEL ? {} : { reasoning: { effort: 'low' as const } }),
    }
    return getOpenAI().responses.create(body, { timeout: 70_000, maxRetries: 1 })
  }
  let response: Response
  try {
    response = await request(MODEL)
  } catch (err) {
    // This OpenAI account may not have the newer model
    if (MODEL === OLDER_MODEL || !(err instanceof OpenAI.APIError) || ![403, 404].includes(err.status ?? 0)) throw err
    response = await request(OLDER_MODEL)
  }
  const sources: Source[] = []
  for (const item of response.output) {
    if (item.type !== 'message') continue
    for (const part of item.content) {
      if (part.type !== 'output_text') continue
      for (const a of part.annotations) if (a.type === 'url_citation') sources.push({ title: a.title || a.url, url: a.url })
    }
  }
  if (!response.output_text.trim()) throw new Error('OpenAI returned an empty answer')
  return readAnswer(q, response.output_text.trim(), sources, profile)
}

export async function checkAi(profile: BusinessProfile): Promise<AiResult> {
  const results = await Promise.allSettled(questionsFor(profile).map((q) => ask(q, profile)))
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
  // Half a set of answers cannot be compared with last time
  if (failed) {
    console.error('ChatGPT check failed:', failed.reason)
    throw new PlannerError('ChatGPT did not answer all the questions. Please try again in a few minutes.', 502)
  }
  return { answers: results.map((r) => (r as PromiseFulfilledResult<AiAnswer>).value) }
}
