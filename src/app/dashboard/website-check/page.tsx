'use client'

import { useState } from 'react'
import { Check, ChevronDown, Copy, Loader2 } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { LoadingOrError, longDate, useVisibility, Working } from '@/components/visibility/shared'
import type { CheckView, Finding, FindingGroup, WebsiteResult } from '@/lib/visibility/types'

const GROUPS: Record<FindingGroup, string> = {
  google: 'Being found on Google',
  customers: 'Winning customers',
  ai: 'ChatGPT and other AI',
}

export default function WebsiteCheckPage() {
  const { query, run, isRunning } = useVisibility()
  const [typed, setTyped] = useState<string | null>(null)
  const data = query.data
  const url = typed ?? data?.website.latest?.target ?? data?.profile?.website ?? ''
  const running = isRunning('website')

  return (
    <>
      <Header title="Website check" description="See what to fix so more people find you and get in touch" />
      <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
        {!data ? <LoadingOrError query={query} /> : (
          <>
            {data.canRun && (
              <Card>
                <CardContent className="space-y-3 p-5">
                  <form
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                    onSubmit={(e) => { e.preventDefault(); run('website', { url }) }}
                  >
                    <label className="flex-1 space-y-1 text-sm font-medium text-gray-700">
                      Your website
                      <Input value={url} onChange={(e) => setTyped(e.target.value)} placeholder="www.mybakery.com" inputMode="url" autoCapitalize="none" disabled={running} />
                    </label>
                    <Button type="submit" disabled={running || !url.trim()}>
                      {running && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {data.website.latest ? 'Check again' : 'Check my website'}
                    </Button>
                  </form>
                  {running ? <Working>Reading your website. This takes up to a minute.</Working> : (
                    <p className="text-sm text-gray-500">
                      {data.weekly && data.paid ? 'We also check it for you every week.' : 'Free. Check again after you change something, or about once a week.'}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
            {data.website.latest && <Results latest={data.website.latest} previous={data.website.previous} />}
          </>
        )}
      </div>
    </>
  )
}

function Results({ latest, previous }: { latest: CheckView<WebsiteResult>; previous: CheckView<WebsiteResult> | null }) {
  const { findings } = latest.result
  const good = findings.filter((f) => f.ok)
  const toFix = findings.filter((f) => !f.ok).sort((a, b) => Number(b.important) - Number(a.important))
  const before = new Map(previous?.result.findings.map((f) => [f.id, f.ok]))
  const fixed = good.filter((f) => before.get(f.id) === false)
  const broke = toFix.filter((f) => before.get(f.id) === true)

  return (
    <>
      <section className="space-y-1">
        <h2 className="text-lg font-semibold text-gray-900">
          {toFix.length === 0 ? 'Everything we checked is in place' : `${toFix.length} ${toFix.length === 1 ? 'thing' : 'things'} to fix, ${good.length} already good`}
        </h2>
        <p className="text-sm text-gray-600">{new URL(latest.result.url).hostname}, checked on {longDate(latest.createdAt)}.</p>
        {fixed.length > 0 && <p className="text-sm text-green-700">Fixed since last time: {fixed.map((f) => f.title).join('. ')}.</p>}
        {broke.length > 0 && <p className="text-sm text-orange-700">New since last time: {broke.map((f) => f.title).join('. ')}.</p>}
      </section>

      <ul className="space-y-3">
        {toFix.map((f, i) => <li key={f.id}><FindingCard finding={f} open={i === 0} /></li>)}
      </ul>

      {good.length > 0 && (
        <details className="group rounded-lg border bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between p-4 text-sm font-medium text-gray-900 [&::-webkit-details-marker]:hidden">
            {good.length} already good
            <ChevronDown className="h-4 w-4 text-gray-400 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="space-y-2 border-t p-4">
            {good.map((f) => (
              <li key={f.id} className="flex items-start gap-2 text-sm text-gray-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{f.title}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function FindingCard({ finding: f, open }: { finding: Finding; open: boolean }) {
  return (
    <details className="group rounded-lg border bg-white" open={open}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium text-gray-900">{f.title}</span>
          <span className="mt-0.5 block text-xs text-gray-500">
            {f.important && <span className="mr-2 rounded-full bg-orange-100 px-2 py-0.5 font-medium text-orange-800">Fix first</span>}
            {GROUPS[f.group]}
          </span>
        </span>
        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t p-4 text-sm text-gray-700">
        <p>{f.why}</p>
        <p><span className="font-medium text-gray-900">How to fix it: </span>{f.fix}</p>
        {f.details && f.details.length > 0 && (
          <ul className="list-disc space-y-1 break-all pl-5 text-gray-600">{f.details.map((d) => <li key={d}>{d}</li>)}</ul>
        )}
        {f.copy && <CopyBox label={f.copy.label} text={f.copy.text} />}
      </div>
    </details>
  )
}

function CopyBox({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The text is on the page, so it can still be selected by hand
    }
  }
  return (
    <div className="rounded-md border bg-gray-50">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
        <span className="text-xs font-medium text-gray-600">{label}</span>
        <Button type="button" size="sm" variant="ghost" onClick={copy}>
          {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}{copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap break-words p-3 font-sans text-sm text-gray-900">{text}</pre>
    </div>
  )
}
