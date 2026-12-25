'use client'

import { useMemo, useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PLANNER_LABELS, PLANNER_PLATFORMS, PLANNER_TONES } from '@/lib/planner/platforms'
import { pictureUrl, plannerApi, sendJson, uploadPicture, type Profile } from './types'

const FIELD = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-gray-900">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
    </label>
  )
}

function UploadButton({ label, multiple, busy, onFiles }: { label: string; multiple?: boolean; busy: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-2 h-4 w-4" />}
        {label}
      </Button>
    </>
  )
}

// Every time zone, grouped by region. The common name helps when the city is not the customer's own.
function timeZoneGroups(current: string): [string, { value: string; label: string }[]][] {
  const zones = Array.from(new Set([current, 'UTC', ...Intl.supportedValuesOf('timeZone')]))
  const now = new Date()
  const part = (zone: string, style: 'longGeneric' | 'shortOffset') =>
    new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: style }).formatToParts(now).find((p) => p.type === 'timeZoneName')?.value || ''
  const groups = new Map<string, { value: string; label: string }[]>()
  for (const zone of zones) {
    const [region, ...city] = zone.split('/')
    const group = city.length ? region : 'Other'
    const place = (city.join(', ') || zone).replace(/_/g, ' ')
    const label = `${place} - ${part(zone, 'longGeneric')} (${part(zone, 'shortOffset')})`
    groups.set(group, [...(groups.get(group) || []), { value: zone, label }])
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([region, list]) => [region, list.sort((a, b) => a.label.localeCompare(b.label))])
}

export const emptyProfile = (name: string): Profile => ({
  website: null, name, industry: null, description: '', services: [], area: null, audience: null,
  tone: 'friendly', promotions: null, primaryColor: '#1d4ed8', accentColor: '#f59e0b', logoId: null,
  platforms: ['FACEBOOK', 'INSTAGRAM'], accountIds: [], postsPerWeek: 5, postTime: '10:00',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
})

export function BusinessForm({ initial, photoIds, submitLabel, forArticles, onPhotosChanged, onSaved, onCancel }: {
  initial: Profile
  photoIds: string[]
  submitLabel: string
  forArticles?: boolean // leaves out the choices that matter only for social media
  onPhotosChanged: () => void
  onSaved: () => void
  onCancel?: () => void
}) {
  const [form, setForm] = useState(initial)
  const [services, setServices] = useState(initial.services.join('\n'))
  const [uploading, setUploading] = useState<'logo' | 'photo' | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const timeZones = useMemo(() => timeZoneGroups(initial.timezone), [initial.timezone])
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setForm((f) => ({ ...f, [key]: value }))

  const upload = async (kind: 'logo' | 'photo', files: File[]) => {
    if (files.length === 0) return
    setUploading(kind)
    setError('')
    try {
      for (const file of kind === 'logo' ? files.slice(0, 1) : files) {
        const id = await uploadPicture(file, kind)
        if (kind === 'logo') set('logoId', id)
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(null)
      if (kind === 'photo') onPhotosChanged()
    }
  }

  const removePhoto = async (id: string) => {
    try {
      await plannerApi(`/api/planner/photos?id=${id}`, { method: 'DELETE' })
      onPhotosChanged()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await sendJson('/api/planner/profile', 'PUT', {
        ...form,
        accountIds: undefined, // chosen separately, under Connect
        services: services.split('\n').map((s) => s.trim()).filter(Boolean),
      })
      onSaved()
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Card className="mx-auto max-w-2xl">
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={save} className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Check your business details</h2>
            <p className="mt-1 text-sm text-gray-600">Your {forArticles ? 'articles' : 'posts'} are written from this, so fix anything that is wrong.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name"><Input value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={120} /></Field>
            <Field label="Type of business"><Input placeholder="Bakery" value={form.industry || ''} onChange={(e) => set('industry', e.target.value)} maxLength={80} /></Field>
          </div>
          <Field label="What you do">
            <textarea className={FIELD} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} required minLength={10} maxLength={1000} />
          </Field>
          <Field label="Products or services" hint="One on each line">
            <textarea className={FIELD} rows={4} value={services} onChange={(e) => setServices(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Area you serve"><Input placeholder="Austin, Texas" value={form.area || ''} onChange={(e) => set('area', e.target.value)} maxLength={120} /></Field>
            <Field label="Your customers"><Input placeholder="Local families and offices" value={form.audience || ''} onChange={(e) => set('audience', e.target.value)} maxLength={200} /></Field>
          </div>
          <Field label="Current offers (optional)" hint="Include end dates. We never make up an offer.">
            <textarea className={FIELD} rows={2} placeholder="10% off birthday cakes until January 31" value={form.promotions || ''} onChange={(e) => set('promotions', e.target.value)} maxLength={600} />
          </Field>

          <fieldset className="space-y-4 border-t pt-6">
            <legend className="sr-only">Look and voice</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Tone">
                <select className={`${FIELD} h-10 capitalize`} value={form.tone} onChange={(e) => set('tone', e.target.value)}>
                  {PLANNER_TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Main color"><input type="color" className="h-10 w-full rounded-md border p-1" value={form.primaryColor} onChange={(e) => set('primaryColor', e.target.value)} /></Field>
              <Field label="Second color"><input type="color" className="h-10 w-full rounded-md border p-1" value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} /></Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium">Logo</span>
              {form.logoId && (
                <span className="flex items-center gap-2 rounded-md border bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pictureUrl(form.logoId)} alt="Your logo" className="h-8 max-w-[140px] object-contain" />
                  <button type="button" aria-label="Remove logo" onClick={() => set('logoId', null)}><X className="h-4 w-4 text-gray-500" /></button>
                </span>
              )}
              <UploadButton label={form.logoId ? 'Change logo' : 'Upload logo'} busy={uploading === 'logo'} onFiles={(f) => upload('logo', f)} />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium">Your photos</span>
                <UploadButton label="Add photos" multiple busy={uploading === 'photo'} onFiles={(f) => upload('photo', f)} />
              </div>
              <p className="text-xs text-gray-500">Photos of your work, shop or team make the best posts. Without any, we design pictures in your colors.</p>
              {photoIds.length > 0 && (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {photoIds.map((id) => (
                    <div key={id} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pictureUrl(id)} alt="" className="aspect-square w-full rounded-md object-cover" />
                      <button type="button" aria-label="Remove photo" onClick={() => removePhoto(id)} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="space-y-4 border-t pt-6">
            <legend className="sr-only">Where and when</legend>
            {!forArticles && <><div className="space-y-2">
              <span className="text-sm font-medium">Write posts for</span>
              <div className="flex flex-wrap gap-2">
                {PLANNER_PLATFORMS.map((p) => (
                  <label key={p} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${form.platforms.includes(p) ? 'border-blue-600 bg-blue-50 text-blue-900' : ''}`}>
                    <input
                      type="checkbox"
                      checked={form.platforms.includes(p)}
                      onChange={(e) => set('platforms', PLANNER_PLATFORMS.filter((x) => (x === p ? e.target.checked : form.platforms.includes(x))))}
                    />
                    {PLANNER_LABELS[p]}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="How often">
                <select className={`${FIELD} h-10`} value={form.postsPerWeek} onChange={(e) => set('postsPerWeek', Number(e.target.value))}>
                  <option value={3}>3 times a week</option>
                  <option value={5}>Every weekday</option>
                  <option value={7}>Every day</option>
                </select>
              </Field>
              <Field label="Time of day">
                <Input type="time" value={form.postTime} onChange={(e) => set('postTime', e.target.value)} required />
              </Field>
            </div></>}
            <Field label="Time zone" hint={`Choose the one your customers live in.${forArticles ? '' : ' Upcoming posts move with it.'}`}>
              <select className={`${FIELD} h-10`} value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
                {timeZones.map(([region, zones]) => (
                  <optgroup key={region} label={region}>
                    {zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </Field>
          </fieldset>

          {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
            <Button type="submit" disabled={saving || uploading !== null || form.platforms.length === 0}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
