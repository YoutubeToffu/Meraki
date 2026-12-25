# GrowZen AI - Growth Workspace

<div align="center">
  <h3>AI-Assisted Growth for Startups</h3>
  <p>Bring growth planning, content, outreach, and insights together</p>
</div>

---

## Overview

GrowZen AI is an AI growth partner for SaaS and AI-native startups. Its website presents a 30-Day Growth Sprint and an ongoing Growth Engine alongside the existing growth workspace.

### Consultation requests

The public consultation form emails requests to `connect@growzenai.com` using
`RESEND_API_KEY` and `EMAIL_FROM` (default: `connect@growzenai.com`). Verify the
sending address/domain in Resend and configure the environment before accepting
requests. Submissions are emailed, not automatically booked on a calendar or
stored as workspace leads. If delivery fails, the visitor sees an error and can
email directly.

## Features

### Growth planning
- Build a growth plan using your business, audience, goals, and channel preferences.

### Content and social
- Follow RSS/Atom sources and develop content ideas from trends.
- Draft, approve, schedule, and publish social posts to connected accounts.

### Outreach and contacts
- Organize contacts, capture inquiries through forms, and manage email campaigns and sequences.
- Use AI assistance to draft outreach and social content.

### Insights and integrations
- Review contact and campaign activity in dashboards.
- Connect LinkedIn for profile information and manually tracked outreach. Other integration availability varies.

AI, email, scheduled processing, and social publishing require the relevant configuration and external services. Results depend on how the tools are used and are not guaranteed.

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS, Radix UI
- **Auth**: NextAuth.js v4 (credentials provider, JWT sessions)
- **Database**: PostgreSQL (Neon) with Prisma ORM
- **State Management**: Zustand, TanStack React Query
- **Charts**: Recharts
- **Validation**: Zod
- **Security**: bcryptjs (password hashing), CSRF protection, org-scoped queries

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/meraki.git
cd meraki
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
DATABASE_URL="postgresql://..."
OPENAI_API_KEY="sk-..."
RESEND_API_KEY="re_..."
# Only for Resend webhooks (delivered, bounced and spam reports). Add https://<site>/api/webhooks/resend in Resend.
# Several Resend accounts: separate their signing secrets with commas.
# RESEND_WEBHOOK_SECRET="whsec_..."
# ... other variables
```

4. Set up the database:
```bash
npm run db:generate
npm run db:push
```

5. Start the development server:
```bash
npm run dev
```

Visit `http://localhost:3000` to see the application.

### Updating an existing database

After pulling Prisma schema changes, run `npm run db:push` against the intended
database before using the updated features. Generating the Prisma client alone
does not create database tables.

Content Intelligence requires the `ContentSource`, `TrendItem`, and `ContentIdea`
tables. If its API reports Prisma error `P2021`, the database schema has not been
updated. If client generation fails with a Windows `EPERM` error on the query
engine DLL, stop the development server, run `npm run db:generate`, then restart
the server.

### Content Intelligence feeds

In Content Intelligence > Sources, add an RSS/Atom URL, a category, and optional
comma-separated topics. By default, adding a source also creates a US-English
Google News companion using the topics (OR matching), or the category when topics
are blank. Identical Google News URLs are reused without changing their settings.
Uncheck the Google News option to add only the original feed. Existing sources
are not automatically backfilled with companions.

Each source has a **Latest days** limit (1–365, default 3). Change it on the source
card and save, then refresh feeds to fetch articles in a wider window. The limit
uses the article publication time, not fetch time, and applies during ingestion,
in Trends, and before generating new ideas. Undated and future-dated articles are
excluded. Previously generated ideas/drafts and stored articles are not deleted.
The Google News request also includes the configured `when:Nd` search filter.
Companion sources have independent settings after creation.

Feed refreshes have a persisted 15-minute cooldown, including across restarts and
overlapping refresh requests for the same source. HTTP 429 means the upstream
feed provider is rate limiting the server; GrowZen AI does not immediately retry.
It honors `Retry-After` (seconds or an HTTP date), with a minimum 15-minute wait.
A Google News 429 also pauses other existing Google News searches in the same
organization until that time. The Sources tab shows the error and the next
refresh time, and refresh notifications report skipped/failed sources.
This does not guarantee Google will accept the next request; use direct publisher
feeds while it is rate limiting. Refreshes are sequential to avoid feed bursts.

Suggested recruitment/HR sources:
- HR Dive: https://www.hrdive.com/feeds/news/
- RecruitingDaily: https://recruitingdaily.com/feed/
- Google News (AI recruiting, US English):
  https://news.google.com/rss/search?q=AI%20recruiting%20when%3A3d&hl=en-US&gl=US&ceid=US%3Aen

## Project Structure

```
meraki/
├── prisma/
│   └── schema.prisma          # Database schema (17 models)
├── src/
│   ├── proxy.ts                # Sign-in check (protects /dashboard/*)
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── [...nextauth]/  # NextAuth handler
│   │   │   │   └── register/      # User registration
│   │   │   ├── leads/
│   │   │   │   ├── route.ts       # GET (list) + POST (create)
│   │   │   │   └── [id]/route.ts  # GET + PUT + DELETE
│   │   │   ├── templates/
│   │   │   │   ├── route.ts       # GET (list) + POST (create)
│   │   │   │   └── [id]/route.ts  # GET + PUT + DELETE
│   │   │   ├── sequences/
│   │   │   ├── ai/generate/
│   │   │   ├── forms/submit/
│   │   │   └── webhooks/
│   │   ├── auth/
│   │   │   ├── login/page.tsx     # Login page
│   │   │   └── register/page.tsx  # Registration page
│   │   ├── dashboard/             # Protected dashboard pages
│   │   │   ├── leads/
│   │   │   ├── templates/
│   │   │   ├── sequences/
│   │   │   ├── campaigns/
│   │   │   ├── ai/
│   │   │   ├── analytics/
│   │   │   ├── integrations/
│   │   │   └── settings/
│   │   └── page.tsx               # Landing page
│   ├── components/
│   │   ├── providers.tsx          # SessionProvider + QueryClient
│   │   ├── layout/                # Sidebar, Header
│   │   └── ui/                    # Button, Card, Input, Toast
│   └── lib/
│       ├── auth.ts                # NextAuth config
│       ├── auth-helpers.ts        # Server-side auth utilities
│       ├── prisma.ts              # Database client
│       └── utils.ts               # Utility functions
└── package.json
```

## API Endpoints

All `/api/leads` and `/api/templates` routes require authentication and are org-scoped.

### Auth
- `POST /api/auth/register` — Create account (org + user in one transaction)
- `POST /api/auth/callback/credentials` — NextAuth login (via `signIn()`)
- `GET /api/auth/session` — Get current session

### Leads ✅
- `GET /api/leads` — List leads with pagination, search, status/source filters, sorting
- `POST /api/leads` — Create a lead (+ activity log)
- `GET /api/leads/:id` — Get single lead
- `PUT /api/leads/:id` — Update lead (logs status changes)
- `DELETE /api/leads/:id` — Delete lead

### Templates ✅
- `GET /api/templates` — List templates with optional category filter
- `POST /api/templates` — Create template
- `GET /api/templates/:id` — Get single template
- `PUT /api/templates/:id` — Update template
- `DELETE /api/templates/:id` — Delete template

### Sequences (Phase 3)
- `GET /api/sequences` — List all sequences
- `POST /api/sequences` — Create a new sequence

### AI (Phase 2)
- `POST /api/ai/generate` — Generate AI content

### Forms
- `POST /api/forms/submit` — Public lead capture form submission. The owner of the workspace gets an email about it (needs `RESEND_API_KEY`), at most 20 an hour

### Webhooks (Phase 4)

## Configuration

### Email Integration

Set up your email provider (Resend recommended):
```env
RESEND_API_KEY="re_your-api-key"
EMAIL_FROM="connect@growzenai.com"
```
Password resets use `EMAIL_FROM` when set, otherwise they use `connect@growzenai.com`.
Verify the sender domain with Resend before sending email.

### AI Integration

Configure OpenAI for AI-powered features:
```env
OPENAI_API_KEY="sk-your-api-key"
```

### LinkedIn Integration

Set up LinkedIn OAuth:
```env
LINKEDIN_CLIENT_ID="your-client-id"
LINKEDIN_CLIENT_SECRET="your-client-secret"
```

Add this redirect URL to the LinkedIn app: `https://YOUR_APP_URL/api/integrations/linkedin/callback`
(and `https://YOUR_APP_URL/api/social/oauth/linkedin/callback` for Social Publishing).
Enable the **Sign In with LinkedIn using OpenID Connect** and **Share on LinkedIn** products.

### Pages behind the landing page buttons

`/grow` and the pages under it present one goal each (`src/lib/grow.ts`). Prices and "Coming soon" come from `src/lib/products.ts` and
`PRODUCTS_ON_SALE`, so putting a product on sale changes its page after the redeploy. The example pictures in `src/assets/examples` were drawn with the planner's own card designs.

### Social planner: free plans and payment

`/build-my-posts` makes a free plan before sign-up (its old address, `/start`, redirects there). `FREE_PLANS_PER_DAY` (default 100) caps them for all visitors together.

Every free plan has a link that others can open for 14 days (`/build-my-posts/shared/...`). `/dashboard/promotions` shows visits, plans and
sign-ups for each promotion, counted from `?ref=` or `?utm_source=` in links, or else the site that linked here.
`SITE_OWNER_EMAILS` (sign-in emails, separated by commas) lists who can open that page. The same people can make plans on
`/build-my-posts` while signed in, without the visitor limits, to send to businesses. Add only emails that already have an account.

### Products and payment

Three products are sold one by one, each a monthly Stripe subscription: Social Planner, "Get found on Google" and "Customers and email".
Their names, prices and pages are in `src/lib/products.ts`. New accounts see Planner, Accounts and Billing, and each product adds its lines
to the menu once it is paid for. `/dashboard/tools` is the shop. The pages and their APIs check what a workspace has bought (`src/lib/access.ts`).
Accounts made before December 25, 2026 keep everything they had. A plan set by hand in the database (`Organization.plan`) includes every product.

Only the planner is on sale. The others say "Coming soon" until they are listed here, followed by a redeploy:
```env
PRODUCTS_ON_SALE="search,crm"
```
Once "Get found on Google" is on sale, everyone can try one article and the checks for free.

Payment uses Stripe. Nothing has to be set up there for each product.
```env
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```
In Stripe, add a webhook to `https://YOUR_APP_URL/api/billing/webhook` for `checkout.session.completed` and
`customer.subscription.created`, `.updated` and `.deleted`.
A test key works without the webhook, so it can be tried on a preview site. With a live key, checkout stays closed until approved posts go out by themselves.

**Automatic posting.** `vercel.json` calls `/api/planner/process` every 15 minutes, but it does nothing until these are set for
the Production environment and the site is redeployed. This switch covers planner posts only, not emails, sequences or Autopilot.
```env
PLANNER_AUTO_POSTING="true"
CRON_SECRET="at least 16 random letters and numbers"
```
A planner post more than a day late waits for its owner to pick a new date, so switching this on never posts a backlog.

One post a week in a paid plan has four pictures. The slides are stored in the picture's `spec` and served at `/api/media/ID-2.jpg` and up.

"Continue with Google" shows only with `GOOGLE_SIGN_IN="true"`. First add
`https://YOUR_APP_URL/api/auth/callback/google` as a redirect URI of the Google app in `GOOGLE_CLIENT_ID`.

### Website check and "Where you show up"

`/dashboard/website-check` reads a customer's website and lists fixes. `/dashboard/visibility` shows what ChatGPT answers when asked for a business like theirs, and their place on Google Maps.

| Check | Uses | Cost |
|---|---|---|
| Website | nothing extra, plus one `OPENAI_API_KEY` request for suggested texts | under 1 cent |
| ChatGPT | `OPENAI_API_KEY` with web search. `OPENAI_SEARCH_MODEL` changes the model (default `gpt-6.1-terra`, or `gpt-4o` if the account lacks it) | about 10 to 20 cents |
| Google Maps | DataForSEO: `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD`. Hidden until both are set | about 2 cents |

Free accounts can run the ChatGPT and Maps checks once a month, paid ones once a week. `VISIBILITY_CHECKS_PER_DAY` (default 100) caps those two for all customers together.
For weekly checks by themselves, schedule `/api/visibility/process` in `vercel.json`, every hour, with `CRON_SECRET` set. It repeats the checks paying customers have run before.

### Blog articles

`/dashboard/articles` (the "Get found on Google" tool) suggests topics, writes articles with a picture, and publishes the ones the owner approves:
- **WordPress:** the customer approves access on their own site (WordPress "Application Passwords", version 5.6 or later, https only). No developer app is needed. WordPress itself publishes scheduled articles on time.
- **Hosted blog:** `/blogs/<workspace slug>`, for any other website. A scheduled article appears once its time has come, so no scheduler is needed.

One article is free; more articles and publishing need the "Get found on Google" product. The limits are in `src/lib/articles/service.ts`. The picture model is in `src/lib/articles/ai.ts`; if it is not available, the article gets a picture with its title.
The table is in `prisma/sql/2026-12-25-articles.sql`.

### Social account connections (one-click Connect)

Social Publishing → Accounts shows a Connect button per platform. Users sign in on the platform and approve access;
GrowZen stores the encrypted tokens and refreshes them before publishing. Each button becomes active once that
platform's developer app keys are set. Register this redirect URL in each developer app:
`https://YOUR_APP_URL/api/social/oauth/<provider>/callback`

| Platform | Env vars | `<provider>` | Developer app / approval |
|---|---|---|---|
| LinkedIn profiles | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | `linkedin` | Self-serve products: Sign In with OpenID Connect + Share on LinkedIn |
| LinkedIn Company Pages | `LINKEDIN_PAGES_CLIENT_ID`, `LINKEDIN_PAGES_CLIENT_SECRET` | `linkedin` | A second app whose only product is the Community Management API (LinkedIn review). Replaces the profile app for posting |
| Facebook Pages, Instagram | `META_APP_ID`, `META_APP_SECRET` | `meta` | Meta app with Facebook Login for Business; App Review + Business Verification for `pages_manage_posts`, `instagram_content_publish` |
| Threads | `THREADS_APP_ID`, `THREADS_APP_SECRET` | `threads` | Threads use case in a Meta app; App Review for `threads_content_publish` |
| X | `X_CLIENT_ID`, `X_CLIENT_SECRET` | `x` | X developer app, OAuth 2.0 "Web App" type; pay-per-use API credits |
| Pinterest | `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET` | `pinterest` | Trial access, then apply for Standard access |
| TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | `tiktok` | Content Posting API; posts are private until TikTok audits the app |
| YouTube | `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or `YOUTUBE_CLIENT_ID`/`YOUTUBE_CLIENT_SECRET`) | `youtube` | YouTube Data API v3; uploads stay private until Google verifies the app |

Optional: `META_LOGIN_CONFIG_ID` (a Facebook Login for Business configuration, which replaces the permission list), `META_GRAPH_VERSION` (default `v25.0`), `LINKEDIN_API_VERSION` (default `202611`).
Before approval, each platform lets the developer app's own admins/testers connect, so you can test with your own accounts.
WordPress and Medium still connect with an API token (Accounts → "Connect with an API token").

### Connect Gmail (outreach sending)

Set `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` from a Google Cloud OAuth client (type: Web application) with the Gmail API enabled.
Redirect address: `https://<site>/api/gmail/callback`, one per site. Scope: `gmail.send`, which Google must verify before more than 100 people can connect.
The Connect Gmail button stays hidden until both are set. Each organization can send 50 emails per 24 hours through Gmail (`src/lib/gmail.ts`).

### Google Business Profile (reviews and updates)

`/dashboard/google-business` is a tab of "Get found on Google". It stays hidden until `GOOGLE_BUSINESS_CLIENT_ID` and
`GOOGLE_BUSINESS_CLIENT_SECRET` are set, and the site must be redeployed after they are added.

1. Google must first approve the Google Cloud project ([requirements and form](https://developers.google.com/my-business/content/prereqs)).
   Approved projects show a quota of 300 requests a minute for the Business Profile APIs, others show 0.
2. Enable these APIs in that project: Google My Business API, My Business Account Management API, My Business Business Information API.
3. Create an OAuth client (type: Web application) with the redirect address `https://<site>/api/google-business/callback`, one per site.
   Scope: `business.manage`. While the app is in testing, only its listed test users can connect.

Google allows its content to be kept for at most 30 days, so reviews and updates are read live and never saved. Social posts made
from a review use its theme only, never its words or the reviewer's name.

## Deployment

### Vercel (Recommended)

```bash
vercel deploy
```

### Docker

```bash
docker build -t meraki .
docker run -p 3000:3000 meraki
```

## Implementation Plan

### Phase 1: Foundation — Auth + Core CRUD ✅ COMPLETE

- [x] **Authentication** — NextAuth.js with credentials provider, JWT sessions, bcrypt password hashing
- [x] **Registration** — `/api/auth/register` creates Organization + User in a single transaction
- [x] **Login / Logout** — `/auth/login`, `/auth/register` pages with auto-redirect
- [x] **Sign-in check** — All `/dashboard/*` routes protected via `next-auth/middleware`
- [x] **Leads CRUD** — Full REST API (`GET`, `POST`, `PUT`, `DELETE`) with org-scoped Prisma queries, pagination, search, filtering, sorting
- [x] **Leads UI** — Real data via React Query, add/delete modals, status & source filters, loading/error/empty states
- [x] **Templates CRUD** — Full REST API + UI with create/edit modal, category filtering
- [x] **Dashboard** — Real lead metrics (total count, recent leads) fetched from API
- [x] **Sidebar** — Shows logged-in user name, org name, sign-out button via `useSession()`
- [x] **Activity Logging** — Lead creation and status changes logged as Activity records

### Phase 2: Email + AI Integration

- [ ] **Resend Integration** — Wire up email sending via Resend API (`RESEND_API_KEY`)
- [ ] **OpenAI Integration** — Connect `/api/ai/generate` to GPT-4o for real AI content generation
- [ ] **Email Sending from Templates** — Select a template → fill variables → send to lead(s)
- [ ] **AI Email Generation** — Generate personalized outreach emails for selected leads
- [ ] **AI Page** — Wire the AI assistant page to real OpenAI calls
- [ ] **Email Tracking** — Track opens/clicks via pixel + redirect links

### Phase 3: Sequences & Automation

- [ ] **Sequences CRUD** — Full REST API for creating multi-step sequences
- [ ] **Sequence Steps** — Add/edit/reorder steps (email, delay, condition)
- [ ] **Sequence Enrollment** — Enroll leads into sequences manually or via triggers
- [ ] **Sequence Execution Engine** — Background job to process sequence steps on schedule
- [ ] **Sequences UI** — Wire the sequences page to real data with enrollment management
- [ ] **Campaigns** — Wire campaigns page with sequence + template association

### Phase 4: Analytics & Integrations

- [ ] **Analytics Dashboard** — Real metrics: leads by source, conversion rates, pipeline value
- [ ] **Email Analytics** — Open rates, click rates, reply rates per template/campaign
- [ ] **Sequence Analytics** — Step-by-step conversion funnels, drop-off analysis
- [ ] **Webhook System** — Inbound/outbound webhooks for external integrations
- [ ] **Integration Connectors** — HubSpot, Gmail, Google Calendar initial setup
- [ ] **Settings Page** — Org settings, user management, API key management

### Phase 5: Advanced Features & Polish

- [ ] **Lead Scoring** — ML-based scoring using engagement signals
- [ ] **A/B Testing** — Subject line and content variant testing
- [ ] **Team Collaboration** — Multi-user orgs with role-based access (Admin, Member, Viewer)
- [ ] **Bulk Operations** — CSV import/export, bulk status changes, bulk enrollment
- [ ] **Landing Page** — Public marketing page with feature showcase
- [ ] **Mobile Responsive** — Full responsive design for all dashboard pages
- [ ] **Email Warm-up** — Gradual send volume ramp for new domains
- [ ] **LinkedIn Automation** — Connection requests, message sequences

---

## Current Status

| Area | Status | Details |
|------|--------|---------|
| Auth | ✅ Complete | NextAuth credentials, JWT, register/login/logout |
| Database | ✅ Complete | 17 models on Neon PostgreSQL, all tables live |
| Leads | ✅ Complete | Full CRUD + UI with real data |
| Templates | ✅ Complete | Full CRUD + UI with real data |
| Dashboard | ✅ Partial | Real lead metrics, quick actions (pipeline phases pending) |
| Sequences | 🔲 UI Shell | Mock data, no backend |
| Campaigns | 🔲 UI Shell | Mock data, no backend |
| AI Assistant | 🔲 UI Shell | Mock data, no OpenAI wired |
| Analytics | 🔲 UI Shell | Mock charts, no real data |
| Integrations | 🔲 UI Shell | No connectors wired |
| Settings | 🔲 UI Shell | No backend |
| Email Sending | 🔲 Not Started | Resend not wired |

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) for details.

---

<div align="center">
  <p>Built with ❤️ for startups that want to grow</p>
</div>

## Social Publishing

Posts are created under **Dashboard > Social**, must be approved by the workspace **Owner**, then published to connected accounts.

- After pulling: stop the dev server, run `npx prisma generate` and `npm run db:push`.
- Env: `CRON_SECRET` (scheduler auth), `ENCRYPTION_KEY` (token encryption), `OPENAI_API_KEY` (AI drafting), `NEXT_PUBLIC_APP_URL`.
- Schedule `GET /api/social/process` every few minutes with header `Authorization: Bearer <CRON_SECRET>`.
- Accounts are connected by pasted access token (no OAuth yet). YouTube is unsupported, Instagram is image-only, TikTok needs a video URL.
