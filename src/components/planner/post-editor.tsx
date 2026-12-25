'use client'

import { useState } from 'react'
import { Check, ExternalLink, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { CardSlide } from '@/lib/planner/card'
import { PLATFORM_SPECS } from '@/lib/social/platforms'
import { PLANNER_LABELS, type PlannerPlatform } from '@/lib/planner/platforms'
import { pictureUrl, plannerApi, postPictures, postState, sendJson, STATE_LABELS, type PlanItem, type PlannerData } from './types'

// The pictures side by side, to swipe or scroll through like on the network.
function Pictures({ ids, version, alt }: { ids: string[]; version: string; alt: string }) {
  return (
    <div className="space-y-1">
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto rounded-lg" tabIndex={ids.length > 1 ? 0 : undefined} aria-label={ids.length > 1 ? `${ids.length} pictures` : undefined}>
        {ids.map((id, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={pictureUrl(id, version)} alt={i === 0 ? alt : `${alt}, picture ${i + 1}`} className="aspect-square w-full shrink-0 snap-center rounded-lg border bg-gray-100 object-cover" />
        ))}
      </div>
      {ids.length > 1 && <p className="text-center text-xs text-gray-500">{ids.length} pictures. Swipe or scroll sideways to see them all.</p>}
    </div>
  )
}

const LAYOUTS = [
  { id: 'bold', label: 'Color' },
  { id: 'light', label: 'White' },
  { id: 'band', label: 'Side stripe' },
] as const

// The day and time shown to the customer are always in their own time zone.
function inZone(iso: string | null, timeZone: string) {
  const date = iso ? new Date(iso) : new Date()
  return {
    day: new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date),
    time: new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(date),
  }
}

export function PostEditor({ item, data, onClose, onChanged, onMessage }: {
  item: PlanItem
  data: PlannerData
  onClose: () => void
  onChanged: () => Promise<unknown>
  onMessage: (title: string, failed?: boolean) => void
}) {
  const timezone = data.profile?.timezone || 'UTC'
  const start = inZone(item.post.scheduledAt, timezone)
  const [platform, setPlatform] = useState<PlannerPlatform>(item.platforms[0])
  const [texts, setTexts] = useState(item.texts)
  const [headline, setHeadline] = useState(item.headline)
  const [subline, setSubline] = useState(item.subline || '')
  const [layout, setLayout] = useState(item.card?.layout || 'bold')
  const [photoId, setPhotoId] = useState(item.card?.photoId || null)
  const [slides, setSlides] = useState(item.card?.slides ?? null)
  const [day, setDay] = useState(start.day)
  const [time, setTime] = useState(start.time)
  const [busy, setBusy] = useState<string | null>(null)

  const state = postState(item, data.automaticPublishing)
  const locked = state === 'published' || state === 'publishing' || item.post.status === 'PARTIALLY_PUBLISHED' || data.role === 'VIEWER'
  const isOwner = data.role === 'OWNER'
  const base = `/api/planner/items/${item.id}`
  const changes = {
    ...(JSON.stringify(texts) !== JSON.stringify(item.texts) ? { texts } : {}),
    ...(headline !== item.headline ? { headline } : {}),
    ...(subline !== (item.subline || '') ? { subline } : {}),
    ...(layout !== item.card?.layout || photoId !== (item.card?.photoId || null) ? { layout, photoId } : {}),
    ...(JSON.stringify(slides) !== JSON.stringify(item.card?.slides ?? null) ? { slides } : {}),
    ...(day !== start.day || time !== start.time ? { day, time } : {}),
  }
  const changed = Object.keys(changes).length > 0
  const setSlide = (index: number, change: Partial<CardSlide>) =>
    setSlides((all) => all && all.map((s, i) => (i === index ? { ...s, ...change } : s)))
  const text = texts[platform] || ''
  const limit = PLATFORM_SPECS[platform].maxChars

  const run = async (name: string, action: () => Promise<string | null>, close = true) => {
    setBusy(name)
    try {
      const message = await action()
      await onChanged()
      if (message) onMessage(message)
      if (close) onClose()
    } catch (err) {
      onMessage((err as Error).message, true)
    } finally {
      setBusy(null)
    }
  }

  const saveChanges = () => (changed ? sendJson(base, 'PATCH', changes) : Promise.resolve())
  const save = () => run('save', async () => { await saveChanges(); return 'Saved. It needs your approval before it goes out.' })
  const approve = () => run('approve', async () => {
    await saveChanges()
    const result = await sendJson<{ approved: number; moved: number; problems: string[] }>('/api/planner/approve', 'POST', { ids: [item.id] })
    if (result.approved === 0) throw new Error(result.problems[0] || 'This post changed. Please look at it again.')
    return result.moved ? 'Approved, and moved to the next free day' : 'Approved'
  })
  const publish = () => run('publish', async () => {
    const result = await plannerApi<{ status: string; error: string | null }>(`${base}/publish`, { method: 'POST' })
    if (result.status !== 'PUBLISHED') throw new Error(result.error || 'The post did not go out. Please try again.')
    return 'Posted'
  })
  const swap = () => run('swap', async () => { await plannerApi(`${base}/swap`, { method: 'POST' }); return 'Here is a different idea' })
  const remove = () => {
    if (window.confirm('Delete this post?')) run('delete', async () => { await plannerApi(base, { method: 'DELETE' }); return 'Post deleted' })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6 text-left">
            {item.theme}
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATE_LABELS[state].style}`}>{STATE_LABELS[state].label}</span>
          </DialogTitle>
          <DialogDescription className="text-left">
            {new Date(item.post.scheduledAt || Date.now()).toLocaleString(undefined, { timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            {item.cardId && <Pictures ids={postPictures(item)} version={item.pictureVersion} alt={item.headline} />}
            {!locked && (
              <div className="space-y-3">
                <label className="block space-y-1"><span className="text-sm font-medium">Words on the picture</span>
                  <Input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={90} />
                </label>
                <label className="block space-y-1"><span className="text-sm font-medium">Smaller line (optional)</span>
                  <Input value={subline} onChange={(e) => setSubline(e.target.value)} maxLength={120} />
                </label>
                {slides?.map((slide, i) => (
                  <fieldset key={i} className="space-y-2 rounded-md border p-3">
                    <legend className="px-1 text-sm font-medium">Picture {i + 2}</legend>
                    <Input aria-label={`Title on picture ${i + 2}`} value={slide.title} maxLength={60} onChange={(e) => setSlide(i, { title: e.target.value })} />
                    <textarea aria-label={`Text on picture ${i + 2}`} className="w-full rounded-md border p-2 text-sm" rows={2} value={slide.text} maxLength={160} onChange={(e) => setSlide(i, { text: e.target.value })} />
                  </fieldset>
                ))}
                {slides && <button type="button" className="text-sm text-gray-600 underline underline-offset-4" onClick={() => setSlides(null)}>Use only the first picture</button>}
                <div className="space-y-1">
                  <span className="text-sm font-medium">Picture style</span>
                  <div className="flex flex-wrap gap-2">
                    {LAYOUTS.map((l) => (
                      <button key={l.id} type="button" onClick={() => { setLayout(l.id); setPhotoId(null) }} aria-pressed={layout === l.id}
                        className={`rounded-md border px-3 py-1.5 text-sm ${layout === l.id ? 'border-blue-600 bg-blue-50' : ''}`}>{l.label}</button>
                    ))}
                    {data.photoIds.map((id) => (
                      <button key={id} type="button" aria-label="Use this photo" aria-pressed={layout === 'photo' && photoId === id}
                        onClick={() => { setLayout('photo'); setPhotoId(id) }}
                        className={`h-9 w-9 overflow-hidden rounded-md border-2 ${layout === 'photo' && photoId === id ? 'border-blue-600' : 'border-transparent'}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pictureUrl(id)} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  {changed && <p className="text-xs text-gray-500">The picture updates when you save.</p>}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex gap-1 overflow-x-auto border-b" role="tablist">
                {item.platforms.map((p) => (
                  <button key={p} type="button" role="tab" aria-selected={platform === p} onClick={() => setPlatform(p)}
                    className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${platform === p ? 'border-blue-600 font-medium text-blue-600' : 'border-transparent text-gray-500'}`}>{PLANNER_LABELS[p]}</button>
                ))}
              </div>
              <textarea
                aria-label={`${PLANNER_LABELS[platform]} text`}
                className="mt-3 min-h-[220px] w-full rounded-md border p-3 text-sm"
                value={text}
                readOnly={locked}
                onChange={(e) => setTexts((t) => ({ ...t, [platform]: e.target.value }))}
              />
              <p className={`text-right text-xs ${text.length > limit ? 'text-red-600' : 'text-gray-400'}`}>{text.length} / {limit}</p>
            </div>

            {!locked && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1"><span className="text-sm font-medium">Day</span><Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
                <label className="block space-y-1"><span className="text-sm font-medium">Time</span><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
              </div>
            )}

            {item.post.targets.length > 0 && (
              <ul className="space-y-1 text-sm">
                {item.post.targets.map((t) => (
                  <li key={t.id} className="rounded-md bg-gray-50 px-3 py-2">
                    <span className="font-medium">{PLANNER_LABELS[t.account.platform]}</span> <span className="text-gray-500">{t.account.displayName}</span>
                    {t.externalUrl && <a href={t.externalUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-blue-600 hover:underline">View post<ExternalLink className="h-3 w-3" /></a>}
                    {t.lastError && <span className="block text-red-600">{t.lastError}</span>}
                  </li>
                ))}
              </ul>
            )}
            {state === 'missed' && (
              <p className="rounded-md bg-orange-50 p-3 text-sm text-orange-800">
                This post did not go out on its day. {item.post.targets.length > 0 ? 'Pick a new day, or post it now.' : 'Connect an account, then pick a new day.'}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t pt-4">
              {isOwner && !locked && (state === 'review' || changed) && (
                <Button onClick={approve} disabled={!!busy}>{busy === 'approve' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}{changed ? 'Save and approve' : 'Approve'}</Button>
              )}
              {!locked && changed && <Button variant="outline" onClick={save} disabled={!!busy}>{busy === 'save' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>}
              {isOwner && !changed && data.paid && item.post.targets.length > 0 && ['approved', 'missed', 'failed'].includes(state) && (
                <Button variant={state === 'approved' ? 'outline' : 'default'} onClick={publish} disabled={!!busy}>{busy === 'publish' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{state === 'failed' ? 'Try again' : 'Post now'}</Button>
              )}
              {!locked && data.paid && <Button variant="outline" onClick={swap} disabled={!!busy}><RefreshCw className={`mr-2 h-4 w-4 ${busy === 'swap' ? 'animate-spin' : ''}`} />Different idea</Button>}
              {!locked && <Button variant="outline" aria-label="Delete post" onClick={remove} disabled={!!busy}><Trash2 className="h-4 w-4" /></Button>}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
