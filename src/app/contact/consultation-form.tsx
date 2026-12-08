'use client'

import { useState } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'

const fieldClass = 'mt-2 block w-full rounded-xl border border-white/10 bg-[#0a1323] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:ring-blue-400'

const PLAN_OPTIONS = {
  social: 'Social Media (GrowZen Social)',
  sprint: '30-Day Growth Sprint',
  engine: 'GrowZen AI Growth Engine (monthly)',
} as const

export function ConsultationForm({ plan }: { plan?: string }) {
  const defaultService = plan && plan in PLAN_OPTIONS ? PLAN_OPTIONS[plan as keyof typeof PLAN_OPTIONS] : ''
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
    return <div role="status" className="mt-8 rounded-xl border border-blue-400/20 bg-blue-400/10 p-5 text-sm leading-6 text-blue-100">Thank you! Your message has been sent. We&apos;ll review your product and goals and be in touch to arrange a conversation.</div>
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error} You can also email connect@growzenai.com.</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-200">Your name <span className="text-blue-400">*</span><input className={fieldClass} name="name" autoComplete="name" required maxLength={100} placeholder="Jane Smith" /></label>
        <label className="text-sm font-medium text-slate-200">Work email <span className="text-blue-400">*</span><input className={fieldClass} name="email" type="email" autoComplete="email" required maxLength={254} placeholder="jane@company.com" /></label>
      </div>
      <label className="block text-sm font-medium text-slate-200">Company name <span className="text-blue-400">*</span><input className={fieldClass} name="company" autoComplete="organization" required maxLength={150}       placeholder="Your startup" /></label>
      <label className="block text-sm font-medium text-slate-200">What are you interested in? <span className="text-blue-400">*</span>
              <select className={fieldClass} name="service" required defaultValue={defaultService}>
                <option value="" disabled>Select an option</option>
                <option>Social Media (GrowZen Social)</option>
                <option>30-Day Growth Sprint</option>
                <option>GrowZen AI Growth Engine (monthly)</option>
                <option>Not sure yet</option>
        </select>
      </label>
            <label className="block text-sm font-medium text-slate-200">Tell us about your product and growth goals <span className="text-blue-400">*</span><textarea className={`${fieldClass} min-h-[140px] resize-y`} name="message" required minLength={10} maxLength={4000} placeholder="What do you build, who is it for, and what growth challenge are you facing?" /></label>
      <button type="submit" disabled={status === 'sending'} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-500 px-6 py-4 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60">
        {status === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending request...</> : <>Start the Conversation <ArrowRight className="h-4 w-4" /></>}
      </button>
      <p className="text-xs leading-5 text-slate-500">By submitting, you agree that we may contact you about your inquiry.</p>
    </form>
  )
}
