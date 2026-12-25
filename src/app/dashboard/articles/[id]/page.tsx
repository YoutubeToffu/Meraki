'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, ExternalLink, ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { ArticleEditor } from '@/components/articles/article-editor'
import { ConnectWordPress } from '@/components/articles/connect-wordpress'
import { dateIn, isScheduled, siteName, type ArticleItem, type ArticlesData, type ArticleText } from '@/components/articles/types'
import { useConnectResult } from '@/components/articles/use-connect-result'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { pictureUrl, plannerApi, sendJson, uploadPicture } from '@/components/planner/types'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'

export default function ArticlePage() {
  const { id } = useParams<{ id: string }>()!
  useConnectResult()
  const list = useQuery({ queryKey: ['articles'], queryFn: () => plannerApi<ArticlesData>('/api/articles'), staleTime: 0 })
  const text = useQuery({ queryKey: ['article', id], queryFn: () => plannerApi<ArticleText>(`/api/articles/${id}`), staleTime: 0, gcTime: 0 })
  const article = list.data?.articles.find((a) => a.id === id)
  const error = list.error || text.error

  return (
    <>
      <Header title="Blog articles" description="Read it, change what you like, then approve it" />
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
        <Link href="/dashboard/articles" className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"><ArrowLeft className="h-4 w-4" />All articles</Link>
        {list.data && text.data && article && article.status !== 'IDEA' ? <ArticleView key={id} data={list.data} article={article} text={text.data} />
          : list.isLoading || text.isLoading ? <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
          : <p className="py-12 text-center text-sm text-gray-600">{(error as Error)?.message || 'This article is not written yet.'}</p>}
      </div>
    </>
  )
}

function ArticleView({ data, article, text }: { data: ArticlesData; article: ArticleItem; text: ArticleText }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [title, setTitle] = useState(article.title)
  const [summary, setSummary] = useState(article.summary)
  const [body, setBody] = useState<string | null>(null) // null until someone changes the text
  const [busy, setBusy] = useState<string | null>(null)
  const [html] = useState(text.html) // loading the article again must not undo what is being typed
  const [choosing, setChoosing] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const isOwner = data.role === 'OWNER'
  const published = article.status === 'PUBLISHED'
  const readOnly = data.role === 'VIEWER' || (published && !isOwner)
  const base = `/api/articles/${article.id}`
  const changes = {
    ...(title.trim() !== article.title ? { title } : {}),
    ...(summary.trim() !== article.summary ? { summary } : {}),
    ...(body !== null ? { body } : {}),
  }
  const changed = Object.keys(changes).length > 0

  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  const refreshList = () => queryClient.invalidateQueries({ queryKey: ['articles'] })

  // Runs one action at a time. Returns whether it worked.
  const act = async (name: string, run: () => Promise<string | void>) => {
    setBusy(name)
    try {
      const message = await run()
      if (message) toast({ title: message })
      return true
    } catch (err) {
      toast({ title: (err as Error).message, variant: 'destructive' })
      return false
    } finally {
      await refreshList()
      setBusy(null)
    }
  }

  const saveChanges = async () => {
    if (!changed) return
    await sendJson(base, 'PATCH', changes)
    setBody((now) => (now === body ? null : now)) // keep what was typed meanwhile
  }
  const save = () => act('save', async () => {
    await saveChanges()
    return published ? 'Saved, and updated on your blog' : 'Saved'
  })

  const setPicture = (photoId: string | null) => act('picture', async () => {
    await sendJson(`${base}/picture`, 'POST', { photoId })
    setChoosing(false)
    await queryClient.invalidateQueries({ queryKey: ['article', article.id] })
  })
  const upload = (picked: File | undefined) => {
    if (!picked) return
    return act('picture', async () => {
      const photoId = await uploadPicture(picked, 'photo')
      await sendJson(`${base}/picture`, 'POST', { photoId })
      setChoosing(false)
    })
  }

  const publish = (site: string | null, when: { day: string; time: string } | null) => act('publish', async () => {
    await saveChanges()
    const { warning } = await sendJson<{ warning: string | null }>(`${base}/publish`, 'POST', { site, when })
    return warning || (when ? 'Approved. It goes out on the day you chose.' : 'Your article is published')
  })
  const takeDown = () => act('publish', async () => {
    await plannerApi(`${base}/publish`, { method: 'DELETE' })
    return 'It is a draft again, and off your blog'
  })
  const remove = async () => {
    if (!window.confirm('Delete this article? You cannot get it back.')) return
    if (await act('remove', async () => { await plannerApi(base, { method: 'DELETE' }) })) router.push('/dashboard/articles')
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <div className="space-y-3 rounded-lg border bg-white p-4 sm:p-5">
          {article.imageId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pictureUrl(article.imageId)} alt="Picture at the top of the article" className="aspect-video w-full rounded-md bg-gray-100 object-cover" />
          )}
          {!readOnly && !published && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setChoosing(!choosing)}><ImagePlus className="mr-2 h-4 w-4" />Use my photo</Button>
                <Button size="sm" variant="outline" disabled={busy !== null || text.picturesLeft === 0} onClick={() => setPicture(null)}>
                  {busy === 'picture' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}{busy === 'picture' ? 'Making a picture...' : 'Another picture'}
                </Button>
              </div>
              {choosing && (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  <input ref={file} type="file" accept="image/*" aria-label="Upload a photo" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
                  <button type="button" disabled={busy !== null} onClick={() => file.current?.click()} className="flex aspect-square items-center justify-center rounded-md border border-dashed text-xs text-gray-600 hover:bg-gray-50">Upload</button>
                  {data.photoIds.map((p) => (
                    <button key={p} type="button" aria-label="Use this photo" disabled={busy !== null} onClick={() => setPicture(p)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={pictureUrl(p)} alt="" className="aspect-square w-full rounded-md object-cover hover:opacity-80" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-gray-900">Title</span>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} readOnly={readOnly} className="h-11 text-base font-semibold" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-gray-900">Description shown on Google</span>
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} maxLength={300} readOnly={readOnly} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
        </div>
        <ArticleEditor html={html} readOnly={readOnly} onChange={setBody} />
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6">
        {!readOnly && (
          <Button variant="outline" className="w-full bg-white" disabled={!changed || busy !== null} onClick={save}>
            {busy === 'save' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{changed ? 'Save changes' : 'All changes saved'}
          </Button>
        )}
        {published ? <PublishedPanel article={article} timezone={data.profile!.timezone} canChange={isOwner} busy={busy !== null} onTakeDown={takeDown} />
          : isOwner ? <PublishPanel data={data} articleId={article.id} busy={busy} onPublish={publish} onSave={async () => !changed || save()} onError={(m) => toast({ title: m, variant: 'destructive' })} />
          : <p className="rounded-lg border bg-white p-4 text-sm text-gray-600">The owner of this workspace approves and publishes articles.</p>}
        <CopyArticle title={title} />
        {!readOnly && !published && (
          <button type="button" onClick={remove} disabled={busy !== null} className="flex w-full items-center justify-center gap-2 py-2 text-sm text-gray-500 hover:text-red-700"><Trash2 className="h-4 w-4" />Delete article</button>
        )}
      </aside>
    </div>
  )
}

function PublishPanel({ data, articleId, busy, onPublish, onSave, onError }: {
  data: ArticlesData
  articleId: string
  busy: string | null
  onPublish: (site: string | null, when: { day: string; time: string } | null) => void
  onSave: () => Promise<boolean>
  onError: (message: string) => void
}) {
  const [chosen, setChosen] = useState<string>(data.wordpress[0]?.site ?? 'hosted')
  const [later, setLater] = useState(false)
  const [day, setDay] = useState('')
  const [time, setTime] = useState(data.profile!.postTime)

  if (!data.paid) {
    return (
      <Card>
        <CardContent className="space-y-3 p-5">
          <p className="font-semibold text-gray-900">Put it on your website</p>
          <p className="text-sm text-gray-600">With Get found on Google, approved articles appear on your WordPress site or on a blog we host for you.</p>
          <BuyButton product="search" open={data.checkoutOpen} onError={onError} label="Publish my articles" />
        </CardContent>
      </Card>
    )
  }

  const option = 'flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50'
  const connecting = chosen === 'connect'
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <fieldset className="space-y-2">
          <legend className="mb-2 font-semibold text-gray-900">Where should it go?</legend>
          {data.wordpress.map((w) => (
            <label key={w.id} className={option}>
              <input type="radio" name="site" checked={chosen === w.site} onChange={() => setChosen(w.site)} className="mt-0.5" />
              <span className="min-w-0"><span className="block break-words font-medium">{siteName(w.site)}</span><span className="text-gray-600">Your WordPress site</span></span>
            </label>
          ))}
          {data.wordpress.length === 0 && (
            <label className={option}>
              <input type="radio" name="site" checked={connecting} onChange={() => setChosen('connect')} className="mt-0.5" />
              <span><span className="block font-medium">My WordPress site</span><span className="text-gray-600">Connect it once</span></span>
            </label>
          )}
          <label className={option}>
            <input type="radio" name="site" checked={chosen === 'hosted'} onChange={() => setChosen('hosted')} className="mt-0.5" />
            <span><span className="block font-medium">A blog we host for you</span><span className="text-gray-600">For any other website, or none</span></span>
          </label>
        </fieldset>

        {connecting ? <ConnectWordPress website={data.profile!.website} articleId={articleId} beforeLeave={onSave} /> : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onPublish(chosen === 'hosted' ? null : chosen, later ? { day, time } : null) }}>
            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="when" checked={!later} onChange={() => setLater(false)} />Publish now</label>
              <label className="flex items-center gap-2"><input type="radio" name="when" checked={later} onChange={() => setLater(true)} />On a day I choose</label>
              {later && (
                <div className="space-y-1">
                  <div className="flex gap-2">
                    <Input type="date" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} required className="min-w-0 flex-1" />
                    <Input type="time" aria-label="Time" value={time} onChange={(e) => setTime(e.target.value)} required className="w-28" />
                  </div>
                  <p className="text-xs text-gray-500">{data.profile!.timezone.replace(/_/g, ' ')} time</p>
                </div>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={busy !== null}>
              {busy === 'publish' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{later ? 'Approve and schedule' : 'Approve and publish'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

function PublishedPanel({ article, timezone, canChange, busy, onTakeDown }: {
  article: ArticleItem
  timezone: string
  canChange: boolean
  busy: boolean
  onTakeDown: () => void
}) {
  const scheduled = isScheduled(article)
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <p className="font-semibold text-gray-900">{scheduled ? 'Approved and scheduled' : 'Published'}</p>
        <p className="text-sm text-gray-600">
          {article.publishAt && dateIn(article.publishAt, timezone)}, {article.site ? siteName(article.site) : 'your GrowZen AI blog'}
        </p>
        {!scheduled && article.url && (
          <a href={article.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ className: 'w-full' })}>See it on your blog<ExternalLink className="ml-2 h-4 w-4" /></a>
        )}
        {canChange && <Button variant="outline" className="w-full" disabled={busy} onClick={onTakeDown}>{scheduled ? 'Cancel and edit' : 'Take it down'}</Button>}
      </CardContent>
    </Card>
  )
}

// For websites we cannot publish to. Headings, lists and links survive pasting into most website builders.
function CopyArticle({ title }: { title: string }) {
  const { toast } = useToast()
  const copy = async () => {
    const editor = document.querySelector<HTMLElement>('[aria-label="Article text"]')
    if (!editor) return
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([editor.innerHTML], { type: 'text/html' }),
          'text/plain': new Blob([editor.innerText], { type: 'text/plain' }),
        }),
      ])
      toast({ title: 'Copied. Paste it into your website.' })
    } catch {
      toast({ title: 'Your browser did not allow copying. Select the text and copy it yourself.', variant: 'destructive' })
    }
  }
  return (
    <div className="space-y-2 rounded-lg border bg-white p-4 text-sm">
      <p className="text-gray-600">Using Wix, Shopify or something else? Copy the article and paste it there.</p>
      <Button size="sm" variant="outline" onClick={copy} aria-label={`Copy the article: ${title}`}><Copy className="mr-2 h-4 w-4" />Copy article</Button>
    </div>
  )
}
