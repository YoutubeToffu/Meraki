'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { ArrowRight, Loader2, Lock } from 'lucide-react'
import { GoogleButton } from '@/components/google-button'
import s from '@/components/marketing/marketing.module.css'
import { plannerApi, sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { TrialView } from '@/lib/planner/trial'
import { isSameWebsite, takeWebsite } from '@/lib/planner/website-handover'

const PLANNER = '/dashboard/planner'
const FIELD = 'w-full rounded-xl border-0 bg-white px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-4 focus:ring-[#6e8cff]/60'

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })

export function StartFlow({ website = '' }: { website?: string }) {
  const [plan, setPlan] = useState<TrialView | null>(null)
  const [step, setStep] = useState<'loading' | 'ask' | 'reading' | 'writing' | 'failed' | 'ready'>('loading')
  const [error, setError] = useState('')
  const [address, setAddress] = useState(website)

  const write = async () => {
    setStep('writing')
    setError('')
    try {
      const made = await plannerApi<TrialView>('/api/start/write', { method: 'POST' })
      setPlan(made)
      setStep(made.status === 'READY' ? 'ready' : 'writing')
    } catch (err) {
      setError((err as Error).message)
      setStep('failed')
    }
  }

  const show = (found: TrialView | null) => {
    setPlan(found)
    if (!found) setStep('ask')
    else if (found.status === 'READY') setStep('ready')
    else if (found.status === 'WRITING') setStep('writing')
    else if (found.status === 'FAILED') {
      setError('We could not write your posts just now.')
      setStep('failed')
    } else write()
  }

  // Someone who reloads or comes back sees the plan they already made
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    const typed = takeWebsite()
    if (typed) setAddress(typed)
    plannerApi<TrialView | null>('/api/start').catch(() => null).then((found) => {
      // A different website typed on the home page gets its own plan
      if (typed && !isSameWebsite(typed, found?.website ?? null)) begin({ url: typed })
      else show(found)
    })
    // Runs once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The writing may be running in a request this tab did not start
  useEffect(() => {
    if (step !== 'writing') return
    const timer = setInterval(async () => {
      const now = await plannerApi<TrialView | null>('/api/start').catch(() => null)
      if (now && now.status !== 'WRITING' && now.status !== 'READ') show(now)
    }, 5000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const begin = async (input: { url: string } | { name: string; description: string }) => {
    setStep('reading')
    setError('')
    try {
      show(await sendJson<TrialView>('/api/start', 'POST', { ...input, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }))
    } catch (err) {
      setError((err as Error).message)
      setStep('ask')
    }
  }

  const startAgain = async () => {
    await plannerApi('/api/start', { method: 'DELETE' }).catch(() => {})
    setPlan(null)
    setError('')
    setStep('ask')
  }

  if (step === 'ready' && plan) return <Result plan={plan} onStartAgain={startAgain} />

  return (
    <main className={`${s.hero} flex flex-1 items-center px-5 py-16 sm:py-24`}>
      <div className="relative z-10 mx-auto w-full max-w-2xl text-center">
        {step === 'loading' ? <Loader2 className="mx-auto h-8 w-8 animate-spin text-white/70" />
          : step === 'ask' || step === 'reading' ? <Ask address={address} busy={step === 'reading'} error={error} onBegin={begin} />
          : step === 'writing' ? (
            <div role="status" className="space-y-4">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#65e0d5]" />
              <h1 className="!text-3xl sm:!text-4xl">Planning 30 days for {plan?.name || 'your business'}</h1>
              <p className="text-[#c2cbe2]">We are choosing topics and writing your first posts. This takes about a minute.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <h1 className="!text-3xl sm:!text-4xl">That did not work</h1>
              <p role="alert" className="text-[#c2cbe2]">{error}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={write}>Try again</button>
                <button type="button" className={`${s.btn} ${s.btnGhost}`} onClick={startAgain}>Use another website</button>
              </div>
            </div>
          )}
      </div>
    </main>
  )
}

function Ask({ address, busy, error, onBegin }: { address: string; busy: boolean; error: string; onBegin: (input: { url: string } | { name: string; description: string }) => void }) {
  const [hasSite, setHasSite] = useState(true)
  const [url, setUrl] = useState(address)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  return (
    <>
      <h1 className="!max-w-none !text-4xl sm:!text-5xl">Get 30 days of social posts for your business</h1>
      <p className="mx-auto max-w-lg text-lg text-[#c2cbe2]">We plan the month and write your first 3 posts, free. You don&apos;t need an account to see them.</p>
      <form
        className="mx-auto mt-8 max-w-xl space-y-3 text-left"
        onSubmit={(event) => {
          event.preventDefault()
          onBegin(hasSite ? { url } : { name, description })
        }}
      >
        {hasSite ? (
          <input className={FIELD} aria-label="Website address" placeholder="www.mybakery.com" value={url} onChange={(e) => setUrl(e.target.value)} autoCapitalize="none" autoCorrect="off" inputMode="url" required disabled={busy} />
        ) : (
          <>
            <input className={FIELD} aria-label="Business name" placeholder="Business name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} disabled={busy} />
            <textarea className={FIELD} rows={3} aria-label="What your business does" placeholder="What you do, and where. For example: We bake custom birthday cakes in Austin, Texas." value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} maxLength={1000} disabled={busy} />
          </>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" className={`${s.btn} ${s.btnPrimary} w-full`} disabled={busy}>
          {busy ? <><Loader2 className="h-5 w-5 animate-spin" />{hasSite ? 'Reading your website...' : 'Starting...'}</> : <>Build my posts <ArrowRight className="h-5 w-5" /></>}
        </button>
      </form>
      <button type="button" className="mt-5 text-sm text-[#aab9ff] underline underline-offset-4" disabled={busy} onClick={() => setHasSite(!hasSite)}>
        {hasSite ? "I don't have a website" : 'I have a website'}
      </button>
    </>
  )
}

function Result({ plan, onStartAgain }: { plan: TrialView; onStartAgain: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
      <h1 className="text-3xl sm:text-4xl">Your next 30 days, {plan.name}</h1>
      <p className="mt-3 text-gray-600">
        Your first {plan.posts.length} posts are written. {plan.topics.length} more are planned. You can change every word after you save them.
      </p>
      <div className="mt-8 grid items-start gap-x-8 gap-y-10 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {plan.posts.map((post, i) => (
            <article key={post.day} className="overflow-hidden rounded-2xl border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/start/picture/${i}`} alt={post.headline} className="aspect-square w-full bg-gray-100 object-cover" />
              <div className="space-y-2 p-4">
                <p className="text-xs font-medium text-gray-500">{dayLabel(post.day)}</p>
                <p className="whitespace-pre-line break-words text-sm text-gray-700">{Object.values(post.texts)[0]}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="space-y-4 lg:sticky lg:top-6 lg:row-span-2">
          <SaveCard />
          <button type="button" onClick={onStartAgain} className="w-full text-center text-sm text-gray-500 underline underline-offset-4">Not your business? Start again</button>
        </div>
        <section>
          <h2 className="text-xl">Coming up</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {plan.topics.map((topic) => (
              <li key={topic.day} className="flex items-start gap-3 rounded-xl border p-3 text-sm">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                <span className="min-w-0">
                  <span className="block text-xs text-gray-500">{dayLabel(topic.day)} · {topic.theme}</span>
                  <span className="block font-medium text-gray-800">{topic.headline}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}

function SaveCard() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await sendJson('/api/start/save', 'POST', { email, password })
      const result = await signIn('credentials', { email, password, redirect: false })
      // The plan is safe in the account either way
      window.location.href = result?.error ? `/auth/login?next=${PLANNER}` : PLANNER
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50 p-5">
      <div>
        <h2 className="text-xl">Save your plan</h2>
        <p className="mt-1 text-sm text-gray-600">Free. No card needed.</p>
      </div>
      <GoogleButton callbackUrl={() => PLANNER} />
      <form onSubmit={save} className="space-y-3">
        <Input type="email" aria-label="Email" placeholder="you@company.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input type="password" aria-label="Choose a password" placeholder="Choose a password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        <p className="text-xs text-gray-500">At least 8 characters</p>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save my plan</Button>
      </form>
      <p className="text-center text-xs text-gray-500">
        Already have an account? <Link href={`/auth/login?next=${PLANNER}`} className="underline">Sign in</Link>
      </p>
    </div>
  )
}
