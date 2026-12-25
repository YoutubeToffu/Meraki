import sharp from 'sharp'
import { z } from 'zod'
import { getOpenAI } from '@/lib/social/ai'
import { askForJson, businessBrief, HONESTY, numbered, text, type BusinessDetails } from '@/lib/planner/ai'
import { keepOwnLinks, wordCount } from '@/lib/articles/markdown'

const PICTURE_MODEL = 'gpt-image-2.6-flare'
const MIN_WORDS = 350

export interface ArticleIdea { keyword: string; title: string; summary: string }
// A search people already see this website for, from Google Search Console
export interface GoogleSearch { query: string; shown: number; position: number }

const ideaSchema = z.object({ keyword: text(80), title: text(110), summary: text(300) })

export async function suggestArticles(profile: BusinessDetails, count: number, avoid: string[], searches: GoogleSearch[]): Promise<ArticleIdea[]> {
  const raw = (await askForJson(
    `You choose blog article topics that help a small business be found on Google by its future customers.
Return JSON: {"ideas": [{"keyword": string, "title": string, "summary": string}]} with exactly ${count} ideas.
- "keyword": the words a customer would type into Google, 2 to 7 words, lower case. Prefer specific searches over broad ones. Include the area in 2 or 3 of them when the business serves one.
- "title": a clear article title that answers that search, at most 65 characters. No clickbait.
- "summary": one sentence on what the reader will learn.
Mix buying questions (cost, how to choose, what to expect) with practical help. Every topic must relate to something this business offers. Never name a competitor.
Do not promise prices, results or numbers in a title.
If the business details are not in English, write everything in their language.
${HONESTY}`,
    businessBrief(profile) +
      (searches.length
        ? `\n\nPeople already see this website on Google for these searches, but not at the top. Use the ones that suit an article:\n${searches
            .map((s) => `- ${s.query} (shown ${s.shown} times, place ${Math.round(s.position)})`)
            .join('\n')}`
        : '') +
      (avoid.length ? `\n\nAlready covered, so choose something different:\n${avoid.slice(0, 60).map((t) => `- ${t}`).join('\n')}` : ''),
    0.7,
  )) as { ideas?: unknown }
  const used = new Set(avoid.map((t) => t.toLowerCase()))
  const ideas: ArticleIdea[] = []
  for (const { item } of numbered(raw.ideas)) {
    const idea = ideaSchema.safeParse(item)
    if (!idea.success || !idea.data.keyword || !idea.data.title || used.has(idea.data.title.toLowerCase())) continue
    used.add(idea.data.title.toLowerCase())
    ideas.push(idea.data)
  }
  return ideas.slice(0, count)
}

const articleSchema = z.object({ title: text(110), summary: text(200), body: text(30_000), scene: text(300), alt: text(160) })
export type WrittenArticle = z.infer<typeof articleSchema>

export async function writeArticle(profile: BusinessDetails, idea: ArticleIdea): Promise<WrittenArticle | null> {
  let best: WrittenArticle | null = null
  // A second try when the first answer is incomplete or far too short
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const parsed = articleSchema.parse(await askForArticle(profile, idea))
      const article = { ...parsed, title: parsed.title || idea.title, summary: parsed.summary || idea.summary, body: keepOwnLinks(parsed.body, profile.website) }
      if (!best || wordCount(article.body) > wordCount(best.body)) best = article
      if (wordCount(article.body) >= MIN_WORDS) return article
    } catch (err) {
      if (attempt === 1 && !best) throw err
      console.error('Articles: an answer could not be used:', err)
    }
  }
  return best && wordCount(best.body) >= MIN_WORDS / 2 ? best : null
}

const askForArticle = (profile: BusinessDetails, idea: ArticleIdea) =>
  askForJson(
    `You write a helpful blog article for a small business's website, as the business ("we").
Return JSON: {"title": string, "summary": string, "body": string, "scene": string, "alt": string}
- "title": at most 65 characters, with the search words in it where that reads naturally.
- "summary": at most 150 characters. It is the description shown on Google and says what the reader gets.
- "body": 900 to 1200 words in Markdown. Use only ## and ### headings, paragraphs, "- " or "1. " lists, **bold** and links. Do not repeat the title.
  Open by answering the search directly in 2 or 3 sentences. Then 5 to 7 sections with ## headings that a reader can scan. Keep paragraphs under 80 words and give concrete, practical detail.
  End with a short section on how this business can help${profile.website ? `, with one link to ${profile.website}` : ''}. No other links.
- "scene": one sentence describing a simple picture for the top of the article, with no words in it and no recognisable people.
- "alt": a short description of that picture for people who cannot see it.
Write plainly, like a knowledgeable local expert. Avoid cliches such as "in today's fast-paced world", "elevate" or "unlock". Never use placeholders such as [phone number].
General advice must be widely accepted common knowledge. Where cost, health, safety or law matters, say what it depends on and suggest asking a professional. Never cite a study, statistic or source.
If the business details are not in English, write everything in their language.
${HONESTY}`,
    `${businessBrief(profile)}\n\nArticle to write:\nSearch on Google: ${idea.keyword}\nTitle idea: ${idea.title}\nIt should cover: ${idea.summary}`,
    0.6,
  )

export async function drawPicture(profile: BusinessDetails, scene: string): Promise<Buffer> {
  const result = await getOpenAI().images.generate(
    {
      model: PICTURE_MODEL,
      // Drawn on purpose: a made-up photo could pass for the customer's real shop or work
      prompt: `A clean, modern editorial illustration for the top of a blog article by a ${profile.industry || 'local business'}. ${scene} ` +
        `Use a few flat colours that go well with ${profile.primaryColor} and ${profile.accentColor}. No words, letters, numbers, logos or watermarks. The main subject is in the middle.`,
      size: '1536x1024',
      quality: 'medium',
      output_format: 'jpeg',
    },
    { timeout: 120_000, maxRetries: 1 },
  )
  const data = result.data?.[0]?.b64_json
  if (!data) throw new Error('The AI returned no picture')
  return widePicture(Buffer.from(data, 'base64'))
}

export const widePicture = (input: Buffer) =>
  sharp(input).resize(1536, 864, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer()
