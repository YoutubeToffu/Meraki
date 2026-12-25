'use client'

import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Loader2, Sparkles } from 'lucide-react'
import { pictureUrl, plannerApi, sendJson, uploadPicture } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import type { NewUpdate, Update, UpdateState } from '@/lib/google-business/api'
import { MAX_UPDATE_LENGTH } from '@/lib/google-business/limits'

const API = '/api/google-business/updates'
const STATES: Record<UpdateState, { label: string; style: string }> = {
  live: { label: 'On Google', style: 'bg-green-100 text-green-800' },
  checking: { label: 'Google is checking it', style: 'bg-blue-100 text-blue-800' },
  rejected: { label: 'Not accepted by Google', style: 'bg-red-100 text-red-800' },
}

function Composer({ website, onPublished }: { website: string | null; onPublished: () => void }) {
  const { toast } = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [button, setButton] = useState<NewUpdate['button']>(website ? 'link' : 'none')
  const [link, setLink] = useState(website ?? '')
  const [photoId, setPhotoId] = useState<string | null>(null)
  const [busy, setBusy] = useState<'draft' | 'photo' | 'publish' | null>(null)

  const run = async (what: NonNullable<typeof busy>, work: () => Promise<void>) => {
    setBusy(what)
    try {
      await work()
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
    } finally {
      setBusy(null)
    }
  }
  const write = () => run('draft', async () => setText((await sendJson<{ text: string }>(`${API}/draft`, 'POST', { topic: text })).text))
  const addPhoto = (file: File | undefined) => file && run('photo', async () => setPhotoId(await uploadPicture(file, 'photo')))
  const publish = () =>
    run('publish', async () => {
      await sendJson(API, 'POST', { text, photoId, button, link: button === 'link' ? link : null })
      setText('')
      setPhotoId(null)
      toast({ title: 'Your update was sent to Google' })
      onPublished()
    })

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div>
          <label htmlFor="update-text" className="font-semibold text-gray-900">New update</label>
          <p className="text-sm text-gray-600">Type a few words and let AI write it, or write it yourself.</p>
        </div>
        <textarea
          id="update-text"
          rows={5}
          maxLength={MAX_UPDATE_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="For example: we are open late on Fridays"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={write}>
            {busy === 'draft' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}Write it for me
          </Button>
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => fileInput.current?.click()}>
            {busy === 'photo' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImagePlus className="mr-2 h-4 w-4" />}{photoId ? 'Change photo' : 'Add a photo'}
          </Button>
          <input
            ref={fileInput} type="file" accept="image/*" className="hidden" aria-label="Photo"
            onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = '' }}
          />
        </div>
        {photoId && (
          <div className="flex items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pictureUrl(photoId)} alt="Your photo" className="h-32 rounded-md border object-cover" />
            <Button size="sm" variant="ghost" onClick={() => setPhotoId(null)}>Remove photo</Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="update-button" className="text-gray-700">Button under it</label>
          <select id="update-button" value={button} onChange={(e) => setButton(e.target.value as NewUpdate['button'])} className="rounded-md border border-gray-300 py-1.5 text-sm">
            <option value="link">Learn more</option>
            <option value="call">Call now</option>
            <option value="none">No button</option>
          </select>
          {button === 'link' && (
            <Input type="url" aria-label="Link for the button" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} className="min-w-0 flex-1 basis-56" />
          )}
        </div>
        <Button disabled={busy !== null || !text.trim()} onClick={publish}>
          {busy === 'publish' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Publish on Google
        </Button>
      </CardContent>
    </Card>
  )
}

export function UpdatesPanel({ locationId, website, canWrite }: { locationId: string; website: string | null; canWrite: boolean }) {
  const queryClient = useQueryClient()
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['google-updates', locationId],
    queryFn: () => plannerApi<Update[]>(API),
  })

  return (
    <div className="space-y-6">
      {canWrite && <Composer website={website} onPublished={() => queryClient.invalidateQueries({ queryKey: ['google-updates', locationId] })} />}
      <section className="space-y-3">
        <h2 className="font-semibold text-gray-900">Your latest updates</h2>
        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        ) : !data ? (
          <div className="text-sm text-gray-600">
            <p>{(error as Error)?.message || 'Could not load your updates.'}</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-gray-600">Nothing published yet.</p>
        ) : (
          <ul className="divide-y rounded-md border bg-white">
            {data.map((u) => (
              <li key={u.id} className="space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATES[u.state].style}`}>{STATES[u.state].label}</span>
                  <span className="text-gray-500">{u.createdAt && new Date(u.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  {u.state === 'live' && u.link && <a href={u.link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">See it on Google</a>}
                </div>
                <p className="line-clamp-3 whitespace-pre-line break-words text-gray-700">{u.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
