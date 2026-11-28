export type PostSection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
}

export type Post = {
  slug: string
  title: string
  description: string
  category: string
  date: string // ISO yyyy-mm-dd
  keywords: string[]
  intro: string
  sections: PostSection[]
  takeaway: string
}

export const posts: Post[] = [
  {
    slug: 'how-to-get-first-100-customers-b2b-saas',
    title: 'How to Get Your First 100 Customers for a B2B SaaS Startup',
    description:
      'A practical, founder-friendly playbook for finding your first 100 B2B SaaS customers: who to target, where to find them, how to reach out, and what to measure.',
    category: 'Customer Acquisition',
    date: '2026-11-24',
    keywords: ['first 100 customers', 'B2B SaaS customer acquisition', 'SaaS go-to-market', 'early-stage SaaS growth'],
    intro:
      'Most early-stage SaaS companies do not have a product problem. They have a distribution problem. The product works, a few users love it, and growth stalls because nobody has built a repeatable way to reach the next customer. This guide walks through a practical approach to your first 100 customers.',
    sections: [
      {
        heading: 'Start with a narrow ideal customer profile',
        paragraphs: [
          'The fastest way to waste your first year is to sell to "any company that could benefit." Early traction comes from being obviously relevant to one specific group of buyers.',
          'Look at your best current users or pilots and write down what they have in common. Be concrete enough that you could build a list from it.',
        ],
        bullets: [
          'Company type and size (for example, 10 to 100 employees)',
          'Role of the buyer (who feels the pain and who signs)',
          'The trigger event that makes them look for a solution',
          'The tools or workarounds they use today',
        ],
      },
      {
        heading: 'Go where your buyers already pay attention',
        paragraphs: [
          'Pick two or three channels and go deep rather than testing ten at once. For most B2B SaaS products, the early channels are direct outreach, LinkedIn, communities where your buyers ask questions, and content that answers those questions.',
          'Your goal in the first 100 customers is learning as much as selling. Every conversation tells you which words resonate, which objections appear, and which segments convert.',
        ],
      },
      {
        heading: 'Do outreach that is researched, not mass-blasted',
        paragraphs: [
          'Generic cold email is easy to ignore. A short message that shows you understand the prospect\'s situation, and offers something useful, gets read. Research each account for a real reason to reach out: a hire, a launch, a public problem, or a clear fit with your product.',
          'AI can speed up the research and first drafts, but a person should decide who to contact and why. Quality of targeting beats volume at this stage.',
        ],
      },
      {
        heading: 'Make it easy to say yes',
        paragraphs: [
          'Interest dies in friction. Check that your landing page states who the product is for and what it does in one sentence, that there is a single clear next step, and that a prospect can start or book a call without a long form.',
        ],
      },
      {
        heading: 'Track a few numbers and learn weekly',
        paragraphs: [
          'You do not need a complex dashboard. Track how many prospects you contacted, how many replied, how many booked a conversation, and how many became customers. Review them weekly and change one variable at a time: the segment, the message, or the offer.',
        ],
      },
    ],
    takeaway:
      'Narrow your target, pick a few channels, reach out with real research, remove friction, and review results weekly. Repeat what works. Results are never guaranteed, but a consistent process makes your next customer far more predictable than guesswork.',
  },
  {
    slug: 'saas-positioning-statement-template',
    title: 'SaaS Positioning Statement: A Simple Template for Founders',
    description:
      'Learn what a SaaS positioning statement is, why unclear positioning slows growth, and how to write one with a simple fill-in template and examples of what to avoid.',
    category: 'Positioning',
    date: '2026-11-20',
    keywords: ['SaaS positioning statement', 'positioning template', 'startup messaging', 'value proposition'],
    intro:
      'If a visitor cannot tell what your product does, who it is for, and why it is different within a few seconds, they leave. Positioning is the work of making that obvious. It shapes your website, outreach, and sales conversations, and it is one of the highest-leverage things an early SaaS team can fix.',
    sections: [
      {
        heading: 'What is positioning?',
        paragraphs: [
          'Positioning is how you define your product in the mind of a specific buyer: the category you belong to, the problem you solve, and why you are the better choice for that audience. It is not a slogan. A slogan is one expression of positioning.',
        ],
      },
      {
        heading: 'A simple positioning template',
        paragraphs: ['Fill in each blank in plain language, then read it aloud. If it sounds like jargon, simplify it.'],
        bullets: [
          'For [target customer]',
          'who [has this problem or need],',
          '[Product] is a [category]',
          'that [key benefit].',
          'Unlike [alternative], we [main differentiator].',
        ],
      },
      {
        heading: 'Common mistakes to avoid',
        paragraphs: ['Most weak positioning fails in predictable ways.'],
        bullets: [
          'Describing features instead of the outcome the buyer cares about',
          'Targeting "everyone" instead of one specific audience',
          'Using buzzwords such as "revolutionary," "next-gen," or "all-in-one platform"',
          'Making claims you cannot support with evidence',
        ],
      },
      {
        heading: 'How to test your positioning',
        paragraphs: [
          'Show your homepage headline to five people in your target audience for five seconds and ask what the product does and who it is for. If they cannot answer, rewrite it. Then use the same wording in outreach and see whether reply rates improve.',
          'Positioning is never finished. Revisit it as you learn from customers, and update your site and sales material together so the message stays consistent.',
        ],
      },
    ],
    takeaway:
      'Clear positioning names a specific buyer, a specific problem, and a specific reason you are the right choice. Write it, test it with real people, and use it everywhere you talk about your product.',
  },
  {
    slug: 'ai-outreach-for-saas-founders',
    title: 'AI Outreach for SaaS Founders: Personalize Without Sounding Like Spam',
    description:
      'How SaaS founders can use AI for prospect research and outreach drafting while keeping messages relevant, human, and respectful, plus a checklist before you hit send.',
    category: 'AI & Outreach',
    date: '2026-11-16',
    keywords: ['AI outreach', 'AI cold email', 'AI prospecting', 'SaaS outbound'],
    intro:
      'AI makes it easy to send a thousand emails. It also makes it easy to send a thousand emails nobody wants. The founders who benefit from AI in outreach use it to research better and draft faster, while keeping a human in charge of who gets contacted and what is said.',
    sections: [
      {
        heading: 'Where AI helps in outreach',
        paragraphs: ['Used well, AI removes the slow, repetitive parts so you can spend your time on judgment.'],
        bullets: [
          'Summarizing a prospect\'s company, product, and recent news',
          'Drafting a first version of a short, relevant message',
          'Suggesting angles based on your ideal customer profile',
          'Organizing replies and follow-up reminders',
        ],
      },
      {
        heading: 'Where humans should stay in charge',
        paragraphs: [
          'Decide who is worth contacting, what the real reason for reaching out is, and what you are comfortable saying under your name. AI can be confidently wrong, so check facts about the prospect before anything is sent.',
        ],
      },
      {
        heading: 'What makes a message feel personal',
        paragraphs: [
          'Personal does not mean inserting a first name. It means the message could only have been written to this person. Reference something specific, explain why it matters to them, and keep the ask small, such as a question or a short call.',
        ],
      },
      {
        heading: 'A checklist before you send',
        paragraphs: ['Run each campaign through a short review.'],
        bullets: [
          'Is this person in my ideal customer profile?',
          'Is there a specific, verifiable reason I am contacting them?',
          'Is the message short and focused on one idea?',
          'Is it honest, with no fake urgency or invented claims?',
          'Does it offer a simple way to opt out?',
        ],
      },
      {
        heading: 'Respect the rules',
        paragraphs: [
          'Cold outreach is regulated in many regions, including requirements around identifying yourself and honoring opt-outs. Check the rules that apply to your market and consult a professional if you are unsure.',
        ],
      },
    ],
    takeaway:
      'Let AI handle research and drafting. Keep people responsible for targeting, accuracy, and tone. Fewer, better messages almost always beat more messages.',
  },
  {
    slug: 'growth-agency-vs-in-house-marketer-early-stage-saas',
    title: 'Growth Agency or In-House Marketer? How Early-Stage SaaS Teams Should Decide',
    description:
      'Should an early-stage SaaS startup hire a marketer or work with a growth partner? Compare cost, speed, expertise, and control, and see when each option makes sense.',
    category: 'Growth Strategy',
    date: '2026-11-12',
    keywords: ['growth agency vs in-house', 'hire a marketer for SaaS', 'SaaS growth partner', 'startup marketing team'],
    intro:
      'At some point every founder-led SaaS company asks the same question: should we hire someone or bring in outside help? Neither answer is always right. The better choice depends on your stage, budget, and how well you already understand your customer.',
    sections: [
      {
        heading: 'When an in-house marketer makes sense',
        paragraphs: [
          'A full-time hire is a strong choice when you already have a clear ideal customer, a few repeatable channels, and enough budget to support a salary plus tools and experiments over many months. An in-house person builds deep product knowledge and owns the work long term.',
        ],
      },
      {
        heading: 'When a growth partner makes sense',
        paragraphs: [
          'A partner can be a better fit earlier on, when you need a plan and momentum more than a permanent role. You get strategy and execution across several disciplines, such as research, positioning, outreach, and content, without committing to a full-time hire before you know which skills you need most.',
        ],
      },
      {
        heading: 'How to compare the options',
        paragraphs: ['Weigh each option against the factors that matter for your stage.'],
        bullets: [
          'Cost and flexibility: salary and tools versus scoped, time-limited engagements',
          'Speed: how quickly work can start and produce learning',
          'Breadth: one generalist versus a team covering several skills',
          'Control and context: how closely the person works with your product day to day',
        ],
      },
      {
        heading: 'Questions to ask any growth partner',
        paragraphs: ['Be cautious of anyone who guarantees results. Ask instead:'],
        bullets: [
          'What exactly will we receive, and by when?',
          'How will you learn our product and customers?',
          'How do you use AI, and what do people review?',
          'How will progress be measured and reported, including what does not work?',
          'What happens when the engagement ends?',
        ],
      },
    ],
    takeaway:
      'If you need a foundation and early momentum, a focused engagement with a growth partner can de-risk the next step. Once your channels are proven and budget allows, an in-house hire can take over. Many teams use both, in sequence.',
  },
]

export function getPost(slug: string) {
  return posts.find((p) => p.slug === slug)
}

export function sortedPosts() {
  return [...posts].sort((a, b) => b.date.localeCompare(a.date))
}

export function readingMinutes(post: Post) {
  const text = [post.intro, post.takeaway, ...post.sections.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])].join(' ')
  return Math.max(1, Math.round(text.split(/\s+/).length / 200))
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}
