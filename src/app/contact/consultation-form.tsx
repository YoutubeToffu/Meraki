'use client'

import { useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { CONTACT_TOPICS, type ContactTopic } from '@/lib/grow'

const fieldClass = 'mt-2 block w-full rounded-xl border border-white/10 bg-[#0a1323] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:ring-blue-400'

const PLAN_OPTIONS = {
  sprint: '30-Day Growth Sprint',
  engine: 'GrowZen AI Growth Engine (monthly)',
} as const

export function ConsultationForm({ plan, about }: { plan?: string; about?: string }) {
  const defaultService = plan && plan in PLAN_OPTIONS ? PLAN_OPTIONS[plan as keyof typeof PLAN_OPTIONS]
    : about && Object.hasOwn(CONTACT_TOPICS, about) ? CONTACT_TOPICS[about as ContactTopic] : ''
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form).entries())
    setError('')
    setStatus('sending')

    try {
      const response = await fetch('/api/consultation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to send your request.')
      form.reset()
      setStatus('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send your request.')
      setStatus('idle')
    }
  }

  if (status === 'sent') {
    return <div role="status" className="mt-8 rounded-xl border border-blue-400/20 bg-blue-400/10 p-5 text-sm leading-6 text-blue-100">Thank you! Your message has been sent. We&apos;ll read it and email you to arrange a time to talk.</div>
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error} You can also email connect@growzenai.com.</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-200">Your name <span className="text-blue-400">*</span><input className={fieldClass} name="name" autoComplete="name" required maxLength={100} placeholder="Jane Smith" /></label>
        <label className="text-sm font-medium text-slate-200">Email <span className="text-blue-400">*</span><input className={fieldClass} name="email" type="email" autoComplete="email" required maxLength={254} placeholder="jane@example.com" /></label>
      </div>
      <label className="block text-sm font-medium text-slate-200">Business name <span className="text-blue-400">*</span><input className={fieldClass} name="company" autoComplete="organization" required maxLength={150} placeholder="Smith Heating and Air" /></label>
      <label className="block text-sm font-medium text-slate-200">What are you interested in? <span className="text-blue-400">*</span>
              <select className={fieldClass} name="service" required defaultValue={defaultService}>
                <option value="" disabled>Select an option</option>
                <option>30-Day Growth Sprint</option>
                <option>GrowZen AI Growth Engine (monthly)</option>
                {Object.values(CONTACT_TOPICS).map((topic) => <option key={topic}>{topic}</option>)}
                <option>Not sure yet</option>
        </select>
      </label>
            <label className="block text-sm font-medium text-slate-200">What does your business do, and what would you like to improve? <span className="text-blue-400">*</span><textarea className={`${fieldClass} min-h-[140px] resize-y`} name="message" required minLength={10} maxLength={4000} placeholder="For example: we repair heating and AC in Springfield. We get plenty of calls but miss many of them after hours." /></label>
      <button type="submit" disabled={status === 'sending'} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-500 px-6 py-4 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60">
        {status === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</> : <>Book a Call <ArrowRight className="h-4 w-4" /></>}
      </button>
      <p className="text-xs leading-5 text-slate-500">By submitting, you agree that we may contact you about your inquiry. See our <a href="/privacy" className="underline underline-offset-2 hover:text-slate-300">Privacy Policy</a>.</p>
    </form>
  )
}
