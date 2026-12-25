'use client'

import { Fragment } from 'react'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { longDate, Working } from '@/components/visibility/shared'
import type { AiAnswer, AiResult, VisibilityData } from '@/lib/visibility/types'

const searches = (r: AiResult) => r.answers.filter((a) => a.about === 'search')
const namedIn = (r: AiResult) => searches(r).filter((a) => a.named).length

export function AiSection({ data, running, onRun }: { data: VisibilityData; running: boolean; onRun: () => void }) {
  const { latest, previous, nextAt } = data.ai
  const total = latest ? searches(latest.result).length : 0
  const named = latest ? namedIn(latest.result) : 0

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">ChatGPT</h2>
        <p className="text-sm text-gray-600">We ask what your customers would ask, and show you the answers.</p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex-1 space-y-1">
            {running ? <Working>Asking ChatGPT. This takes about a minute.</Working> : latest ? (
              <>
                <p className="font-semibold text-gray-900">
                  {named === 0 ? `You were not named in any of the ${total} answers` : `You were named in ${named} of ${total} answers`}
                </p>
                <p className="text-sm text-gray-600">
                  Asked on {longDate(latest.createdAt)}.
                  {previous && ` The time before, it was ${namedIn(previous.result)} of ${searches(previous.result).length}.`}
                </p>
                <p className="text-sm text-gray-600">
                  {data.weekly && data.paid ? 'We ask again every week.' : nextAt ? `You can ask again on ${longDate(nextAt)}.` : 'You can ask again now.'}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-gray-900">Does ChatGPT recommend {data.profile?.name}?</p>
                {!data.profile?.area && (
                  <p className="text-sm text-gray-600">
                    Add your town to your <Link href="/dashboard/planner" className="text-blue-600 underline">business details</Link> first, or the answers will not be about your area.
                  </p>
                )}
              </>
            )}
          </div>
          {data.canRun && !running && !nextAt && <Button onClick={onRun}><MessageCircle className="mr-2 h-4 w-4" />Ask ChatGPT</Button>}
        </CardContent>
      </Card>

      {latest && (
        <>
          {named < total && (
            <p className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              To be named more often, start with the ChatGPT points in your{' '}
              <Link href="/dashboard/website-check" className="font-medium underline">website check</Link>. Nobody can promise a recommendation, and changes can take weeks to show.
            </p>
          )}
          <ul className="space-y-3">
            {latest.result.answers.map((a) => <li key={a.question}><Answer answer={a} /></li>)}
          </ul>
          <p className="text-xs text-gray-500">
            Answers come from OpenAI, the company behind ChatGPT, with web search on. The ChatGPT app can answer differently for each person.
          </p>
        </>
      )}
    </section>
  )
}

function Answer({ answer: a }: { answer: AiAnswer }) {
  const label = a.about === 'search'
    ? a.named ? { text: 'You are named', style: 'bg-green-100 text-green-800' } : { text: 'You are not named', style: 'bg-orange-100 text-orange-800' }
    : a.usesWebsite ? { text: 'Uses your website', style: 'bg-green-100 text-green-800' } : { text: 'Does not use your website', style: 'bg-orange-100 text-orange-800' }
  return (
    <div className="space-y-3 rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-medium text-gray-900">{a.question}</h3>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${label.style}`}>{label.text}</span>
      </div>
      <div className="whitespace-pre-line break-words text-sm text-gray-700"><RichText text={a.answer} /></div>
      {a.sources.length > 0 && (
        <p className="text-xs text-gray-500">
          Sources:{' '}
          {a.sources.map((s, i) => <Fragment key={s.url}>{i > 0 && ', '}<SafeLink url={s.url}>{s.title}</SafeLink></Fragment>)}
        </p>
      )}
    </div>
  )
}

// The address comes from an AI answer, so only ordinary web links become links
function SafeLink({ url, children }: { url: string; children: React.ReactNode }) {
  if (!/^https?:\/\//i.test(url)) return <>{children}</>
  return <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-blue-600 underline">{children}</a>
}

// Shows the bold words and links of an answer. Everything else stays plain text.
function RichText({ text }: { text: string }) {
  const parts = text.replace(/^#{1,6}\s+/gm, '').replace(/^(\s*)[*-]\s+/gm, '$1• ').split(/(\[[^\]]+\]\([^\s)]+\)|\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) => {
        const link = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/)
        if (link) return <SafeLink key={i} url={link[2]}>{link[1]}</SafeLink>
        const bold = part.match(/^\*\*([^*]+)\*\*$/)
        return bold ? <strong key={i}>{bold[1]}</strong> : <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}
