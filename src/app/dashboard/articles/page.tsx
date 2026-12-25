'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Loader2, Pencil, Plus, Search, Sparkles, X } from 'lucide-react'
import { ConnectWordPress } from '@/components/articles/connect-wordpress'
import { dateIn, isScheduled, siteName, type ArticleItem, type ArticlesData } from '@/components/articles/types'
import { useConnectResult } from '@/components/articles/use-connect-result'
import { Header } from '@/components/layout/header'
import { BusinessForm, emptyProfile } from '@/components/planner/business-form'
import { BuyButton } from '@/components/planner/buy-button'
import { pictureUrl, plannerApi, sendJson, type Profile } from '@/components/planner/types'
import { WebsiteStep } from '@/components/planner/website-step'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'

export default function ArticlesPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [found, setFound] = useState<Partial<Profile> | null>(null) // details read from the website
  const [editing, setEditing] = useState(false)
  const [searching, setSearching] = useState(false)
  useConnectResult()

  const query = useQuery({
    queryKey: ['articles'],
    queryFn: () => plannerApi<ArticlesData>('/api/articles'),
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.articles.some((a) => a.busy) ? 4000 : false),
  })
  const data = query.data
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['articles'] })
  const fail = (err: unknown) => toast({ title: (err as Error).message, variant: 'destructive' })

  const findIdeas = async () => {
    setSearching(true)
    try {
      await plannerApi('/api/articles/ideas', { method: 'POST' })
    } catch (err) {
      fail(err)
    } finally {
      await refresh()
      setSearching(false)
    }
  }

  const body = () => {
    if (query.isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(query.error as Error)?.message || 'Could not load your articles.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => query.refetch()}>Try again</Button>
        </div>
      )
    }
    if (!data.profile && !found) return <WebsiteStep onDone={setFound} goal="suggest blog articles that help people find you on Google" />
    if (!data.profile || editing) {
      return (
        <BusinessForm
          initial={data.profile ?? { ...emptyProfile(data.organizationName), ...found, name: found?.name || data.organizationName }}
          photoIds={data.photoIds}
          submitLabel={data.articles.length ? 'Save' : 'Find article ideas'}
          forArticles
          onPhotosChanged={refresh}
          onCancel={data.profile ? () => setEditing(false) : undefined}
          onSaved={async () => {
            await refresh()
            setEditing(false)
            if (data.articles.length === 0) findIdeas()
          }}
        />
      )
    }
    if (searching && data.articles.length === 0) {
      return (
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center" role="status">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <p className="font-semibold text-gray-900">Finding topics your customers search for</p>
            <p className="text-sm text-gray-600">This takes a few seconds.</p>
          </CardContent>
        </Card>
      )
    }
    if (data.articles.length === 0) {
      return (
        <Card className="mx-auto max-w-xl">
          <CardContent className="space-y-4 p-8 text-center">
            <p className="font-semibold text-gray-900">Let&apos;s find topics your customers search for</p>
            <p className="text-sm text-gray-600">We suggest articles that answer their questions. You choose one, we write it, and you approve it before anyone sees it.</p>
            {data.role !== 'VIEWER' && <Button onClick={findIdeas}><Sparkles className="mr-2 h-4 w-4" />Find article ideas</Button>}
          </CardContent>
        </Card>
      )
    }
    return <Articles data={data} searching={searching} onFindIdeas={findIdeas} onChanged={refresh} onError={fail} />
  }

  return (
    <>
      <Header
        title="Blog articles"
        description="Helpful articles that bring people from Google to your business"
        action={data?.profile && !editing && data.role !== 'VIEWER' ? (
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="mr-2 h-4 w-4" />Business details</Button>
        ) : undefined}
      />
      <div className="p-4 sm:p-6">{body()}</div>
    </>
  )
}

function Articles({ data, searching, onFindIdeas, onChanged, onError }: {
  data: ArticlesData
  searching: boolean
  onFindIdeas: () => void
  onChanged: () => Promise<unknown>
  onError: (err: unknown) => void
}) {
  const router = useRouter()
  const [writing, setWriting] = useState<string | null>(null)
  const [topic, setTopic] = useState('')
  const canEdit = data.role !== 'VIEWER'
  const ideas = data.articles.filter((a) => a.status === 'IDEA')
  const written = data.articles.filter((a) => a.status !== 'IDEA')
  const canWrite = data.paid || data.freeLeft > 0

  const write = async (id: string) => {
    setWriting(id)
    try {
      await plannerApi(`/api/articles/${id}/write`, { method: 'POST' })
      router.push(`/dashboard/articles/${id}`)
    } catch (err) {
      onError(err)
      await onChanged()
      setWriting(null)
    }
  }

  const remove = async (idea: ArticleItem) => {
    try {
      await plannerApi(`/api/articles/${idea.id}`, { method: 'DELETE' })
      await onChanged()
    } catch (err) {
      onError(err)
    }
  }

  const addTopic = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      const { id } = await sendJson<{ id: string }>('/api/articles', 'POST', { title: topic })
      setTopic('')
      await onChanged()
      write(id)
    } catch (err) {
      onError(err)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {!data.paid && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="font-semibold text-blue-900">{data.freeLeft > 0 ? 'Your first article is free' : 'Your free article is written'}</p>
              <p className="text-sm text-blue-800">
                {data.freeLeft > 0 ? 'Choose a topic below and we write it with a picture.' : 'Get more articles written, and publish them on your website.'}
              </p>
            </div>
            {data.freeLeft === 0 && <BuyButton product="search" open={data.checkoutOpen} onError={(m) => onError(new Error(m))} label="Get more articles" />}
          </CardContent>
        </Card>
      )}

      {written.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-gray-900">Your articles</h2>
          <ul className="space-y-3">
            {written.map((a) => <WrittenArticle key={a.id} article={a} timezone={data.profile!.timezone} />)}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-gray-900">Ideas</h2>
            <p className="text-sm text-gray-600">Each one answers something your customers may type into Google.</p>
          </div>
          {canEdit && data.paid && (
            <Button size="sm" variant="outline" onClick={onFindIdeas} disabled={searching}>
              {searching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}More ideas
            </Button>
          )}
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {ideas.map((idea) => {
            const busy = writing === idea.id || idea.busy
            return (
              <li key={idea.id} className="flex flex-col gap-3 rounded-lg border bg-white p-4">
                <div className="flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-gray-900">{idea.title}</p>
                    {canEdit && !busy && <button type="button" aria-label={`Remove idea: ${idea.title}`} onClick={() => remove(idea)} className="-m-1 rounded p-1 text-gray-400 hover:text-gray-700"><X className="h-4 w-4" /></button>}
                  </div>
                  {idea.summary && <p className="text-sm text-gray-600">{idea.summary}</p>}
                  {idea.keyword !== idea.title && <p className="flex items-center gap-1.5 pt-1 text-xs text-gray-500"><Search className="h-3 w-3" />{idea.keyword}</p>}
                </div>
                {busy ? (
                  <p role="status" className="flex items-center text-sm text-blue-700"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Writing it now. This takes a minute or two.</p>
                ) : canEdit && canWrite && (
                  <Button size="sm" className="self-start" disabled={writing !== null} onClick={() => write(idea.id)}>Write this article</Button>
                )}
              </li>
            )
          })}
        </ul>
        {canEdit && canWrite && (
          <form onSubmit={addTopic} className="flex flex-wrap gap-2 pt-2">
            <Input aria-label="Your own topic" placeholder="Or type your own topic" value={topic} onChange={(e) => setTopic(e.target.value)} minLength={5} maxLength={110} required className="min-w-0 flex-1 basis-60 bg-white" />
            <Button type="submit" variant="outline" disabled={writing !== null}><Plus className="mr-2 h-4 w-4" />Write it</Button>
          </form>
        )}
      </section>

      <BlogCard data={data} onChanged={onChanged} onError={onError} />
    </div>
  )
}

function WrittenArticle({ article: a, timezone }: { article: ArticleItem; timezone: string }) {
  const scheduled = isScheduled(a)
  const [label, style] = a.status === 'DRAFT' ? ['To review', 'bg-amber-100 text-amber-800']
    : scheduled ? ['Scheduled', 'bg-blue-100 text-blue-800'] : ['Published', 'bg-green-100 text-green-800']
  return (
    <li className="relative flex gap-4 rounded-lg border bg-white p-3 hover:shadow-md">
      {a.imageId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pictureUrl(a.imageId)} alt="" loading="lazy" className="hidden aspect-video w-40 shrink-0 rounded-md bg-gray-100 object-cover sm:block" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>{label}</span>
        <p className="font-medium text-gray-900"><Link href={`/dashboard/articles/${a.id}`} className="after:absolute after:inset-0">{a.title}</Link></p>
        <p className="line-clamp-2 text-sm text-gray-600">{a.summary}</p>
        {a.publishAt && a.status === 'PUBLISHED' && (
          <p className="text-xs text-gray-500">
            {scheduled ? 'Goes out' : 'Published'} {dateIn(a.publishAt, timezone)} {a.site ? `on ${siteName(a.site)}` : 'on your GrowZen AI blog'}
            {!scheduled && a.url && <a href={a.url} target="_blank" rel="noopener noreferrer" className="relative z-10 ml-2 inline-flex items-center gap-1 text-blue-600 hover:underline">Open<ExternalLink className="h-3 w-3" /></a>}
          </p>
        )}
      </div>
    </li>
  )
}

function BlogCard({ data, onChanged, onError }: { data: ArticlesData; onChanged: () => Promise<unknown>; onError: (err: unknown) => void }) {
  const canConnect = data.role === 'OWNER' || data.role === 'ADMIN'
  const disconnect = async (id: string, site: string) => {
    if (!window.confirm(`Disconnect ${siteName(site)}? Articles already published there stay.`)) return
    try {
      await plannerApi(`/api/social/accounts?id=${id}`, { method: 'DELETE' })
      await onChanged()
    } catch (err) {
      onError(err)
    }
  }
  const hosted = data.articles.some((a) => a.status === 'PUBLISHED' && !a.site && !isScheduled(a))
  return (
    <section className="space-y-3 rounded-lg border bg-white p-5">
      <h2 className="font-semibold text-gray-900">Where your articles go</h2>
      {data.wordpress.map((w) => (
        <p key={w.id} className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          <span className="font-medium">{siteName(w.site)}</span> (WordPress)
          {canConnect && <button type="button" onClick={() => disconnect(w.id, w.site)} className="text-blue-600 hover:underline">Disconnect</button>}
        </p>
      ))}
      {data.wordpress.length === 0 && canConnect && (
        <div className="max-w-md space-y-2">
          <p className="text-sm text-gray-700">Is your website made with WordPress? Connect it once, and approved articles appear there.</p>
          <ConnectWordPress website={data.profile?.website ?? null} />
        </div>
      )}
      <p className="text-sm text-gray-700">
        {data.wordpress.length > 0 ? 'You can also use' : 'Any other website, or none? Use'} the blog we host for you and link to it from your website.
        {hosted && <a href={data.blogPath} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-blue-600 hover:underline">Open your blog<ExternalLink className="h-3 w-3" /></a>}
      </p>
    </section>
  )
}
