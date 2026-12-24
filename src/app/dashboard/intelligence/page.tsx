'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import { ExternalLink, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react'

type Source = {
  id: string
  name: string
  url: string
  category: string
  topics: string[]
  maxAgeDays: number
  active: boolean
  lastFetchedAt: string | null
  nextFetchAt: string | null
  lastError: string | null
  _count: { items: number }
}
type Trend = {
  id: string
  title: string
  link: string
  summary: string | null
  publishedAt: string | null
  source: { name: string; category: string }
  _count: { ideas: number }
}
type Idea = {
  id: string
  title: string
  angle: string
  opinion: string | null
  platforms: string[]
  status: 'NEW' | 'DRAFTED' | 'DISMISSED'
  trendItem: { title: string; link: string; source: { name: string; category: string } } | null
}

const TONES = ['professional', 'casual', 'friendly', 'authoritative', 'witty']

async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || 'Request failed')
  return json
}

function SourceAge({ source, onSaved }: { source: Source; onSaved: () => void }) {
  const [days, setDays] = useState(String(source.maxAgeDays))
  const { toast } = useToast()
  const save = useMutation({
    mutationFn: () => api(`/api/intelligence/sources/${source.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ maxAgeDays: Number(days) }),
    }),
    onSuccess: onSaved,
    onError: (error: Error) => toast({ title: error.message, variant: 'destructive' }),
  })
  return (
    <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <label className="text-xs" htmlFor={`age-${source.id}`}>Latest days</label>
      <Input id={`age-${source.id}`} type="number" min={1} max={365} step={1} required
        className="w-20" value={days} onChange={(event) => setDays(event.target.value)} />
      <Button size="sm" variant="outline" disabled={save.isPending || Number(days) === source.maxAgeDays}>Save</Button>
    </form>
  )
}

function SourcesTab({ sources }: { sources: Source[] }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [category, setCategory] = useState('')
  const [topics, setTopics] = useState('')
  const [maxAgeDays, setMaxAgeDays] = useState('3')
  const [addGoogleNews, setAddGoogleNews] = useState(true)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['intel-sources'] })
    queryClient.invalidateQueries({ queryKey: ['intel-trends'] })
  }
  const onError = (e: Error) => toast({ title: e.message, variant: 'destructive' } as any)

  const add = useMutation({
    mutationFn: () =>
      api<{ data: Source; googleNews: Source | null }>('/api/intelligence/sources', {
        method: 'POST',
        body: JSON.stringify({
          name, url, category,
          topics: topics.split(',').map((t) => t.trim()).filter(Boolean),
          maxAgeDays: Number(maxAgeDays), addGoogleNews,
        }),
      }),
    onSuccess: ({ data, googleNews }) => {
      setName(''); setUrl(''); setCategory(''); setTopics(''); invalidate()
      const failures = [data, googleNews].filter((source) => source?.lastError)
      toast({
        title: googleNews ? 'RSS source and Google News companion are ready' : 'Source added',
        description: failures.length
          ? failures.map((source) => `${source?.name}: ${source?.lastError}`).join('; ')
          : 'Open Trends to see recent articles.',
        ...(failures.length ? { variant: 'destructive' as const } : {}),
      })
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/intelligence/sources/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
    onError,
  })
  const toggle = useMutation({
    mutationFn: (s: Source) =>
      api(`/api/intelligence/sources/${s.id}`, { method: 'PATCH', body: JSON.stringify({ active: !s.active }) }),
    onSuccess: invalidate,
    onError,
  })

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm font-medium">Add an RSS / Atom feed</p>
          <div className="grid gap-2 md:grid-cols-2">
            <Input placeholder="Name (e.g. SHRM News)" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Feed URL" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Input placeholder="Category (e.g. HR trends)" value={category} onChange={(e) => setCategory(e.target.value)} />
            <Input placeholder="Topic keywords, comma separated (optional)" value={topics} onChange={(e) => setTopics(e.target.value)} />
            <label className="space-y-1 text-sm">
              <span>Only articles published in the latest days (1–365)</span>
              <Input type="number" min={1} max={365} step={1} value={maxAgeDays} onChange={(e) => setMaxAgeDays(e.target.value)} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={addGoogleNews} onChange={(e) => setAddGoogleNews(e.target.checked)} />
            Automatically add Google News (US English) using topics, or category when topics are blank
          </label>
          <p className="text-xs text-gray-500">The age limit applies to Trends and new ideas too. Articles without a publication date or with future dates are excluded. Existing drafts and ideas are kept.</p>
          <Button onClick={() => add.mutate()} disabled={!name || !url || !category || !Number.isInteger(Number(maxAgeDays)) || Number(maxAgeDays) < 1 || Number(maxAgeDays) > 365 || add.isPending}>
            {add.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
            Add source{addGoogleNews ? ' + Google News' : ''}
          </Button>
        </CardContent>
      </Card>

      {sources.length === 0 && <p className="text-sm text-gray-500">No sources yet.</p>}
      {sources.map((s) => (
        <Card key={s.id}>
          <CardContent className="flex items-center gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {s.name} <span className="ml-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{s.category}</span>
              </p>
              <p className="truncate text-xs text-gray-500">{s.url}</p>
              <p className="text-xs text-gray-500">
                {s._count.items} stored items · latest {s.maxAgeDays} days
                {s.topics.length > 0 && ` · keywords: ${s.topics.join(', ')}`}
                {s.lastFetchedAt && ` · last checked ${new Date(s.lastFetchedAt).toLocaleString()}`}
              </p>
              {s.lastError && <p className="text-xs text-red-600">{s.lastError}</p>}
              {s.nextFetchAt && new Date(s.nextFetchAt) > new Date() && (
                <p className="text-xs text-amber-700">Refresh available after {new Date(s.nextFetchAt).toLocaleString()}. Refresh feeds skips this source until then.</p>
              )}
              <div className="mt-2"><SourceAge key={`${s.id}-${s.maxAgeDays}`} source={s} onSaved={invalidate} /></div>
            </div>
            <Button variant="outline" size="sm" onClick={() => toggle.mutate(s)}>{s.active ? 'Pause' : 'Resume'}</Button>
            <button aria-label="Delete source" onClick={() => remove.mutate(s.id)}><Trash2 className="h-4 w-4 text-red-600" /></button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function TrendsTab({ trends, category }: { trends: Trend[]; category: string }) {
  return (
    <div className="space-y-2">
      {trends.length === 0 && <p className="text-sm text-gray-500">No items yet. Add a source and refresh.</p>}
      {trends.map((t) => (
        <Card key={t.id}>
          <CardContent className="p-3 text-sm">
            <a href={t.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium hover:underline">
              {t.title}<ExternalLink className="h-3 w-3" />
            </a>
            <p className="text-xs text-gray-500">
              {t.source.name} · {t.source.category}
              {t.publishedAt && ` · ${new Date(t.publishedAt).toLocaleDateString()}`}
              {t._count.ideas > 0 && ' · idea generated'}
            </p>
            {t.summary && <p className="mt-1 line-clamp-2 text-gray-600">{t.summary}</p>}
          </CardContent>
        </Card>
      ))}
      {category && <p className="text-xs text-gray-400">Filtered by category: {category}</p>}
    </div>
  )
}

function IdeasTab({ ideas }: { ideas: Idea[] }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [tone, setTone] = useState('professional')
  const [busyId, setBusyId] = useState<string | null>(null)

  const refreshIdeas = () => queryClient.invalidateQueries({ queryKey: ['intel-ideas'] })

  const draft = async (id: string) => {
    setBusyId(id)
    try {
      const { data } = await api<{ data: { accountsMatched: number } }>(`/api/intelligence/ideas/${id}/draft`, {
        method: 'POST',
        body: JSON.stringify({ tone }),
      })
      toast({
        title: data.accountsMatched
          ? 'Draft created. Submit it for approval in Social.'
          : 'Draft created without accounts. Connect accounts in Social, then pick targets.',
      })
      refreshIdeas()
    } catch (e) {
      toast({ title: (e as Error).message, variant: 'destructive' } as any)
    } finally {
      setBusyId(null)
    }
  }
  const dismiss = async (id: string) => {
    try {
      await api(`/api/intelligence/ideas/${id}`, { method: 'DELETE' })
      refreshIdeas()
    } catch (e) {
      toast({ title: (e as Error).message, variant: 'destructive' } as any)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-gray-600">Tone for drafts</span>
        <select className="rounded-md border p-2" value={tone} onChange={(e) => setTone(e.target.value)}>
          {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      {ideas.length === 0 && <p className="text-sm text-gray-500">No ideas yet. Click “Generate ideas”.</p>}
      {ideas.map((i) => (
        <Card key={i.id}>
          <CardContent className="space-y-2 p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">{i.title}</p>
              <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs">{i.status}</span>
            </div>
            <p><span className="font-medium">Angle:</span> {i.angle}</p>
            {i.opinion && <p><span className="font-medium">Opinion:</span> {i.opinion}</p>}
            <p className="text-xs text-gray-500">
              {i.platforms.join(' · ')}
              {i.trendItem && (
                <> · from <a href={i.trendItem.link} target="_blank" rel="noopener noreferrer" className="underline">{i.trendItem.source.name}</a></>
              )}
            </p>
            {i.status === 'NEW' && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => draft(i.id)} disabled={busyId === i.id}>
                  {busyId === i.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
                  Create draft
                </Button>
                <Button size="sm" variant="outline" onClick={() => dismiss(i.id)}>Dismiss</Button>
              </div>
            )}
            {i.status === 'DRAFTED' && (
              <Link href="/dashboard/social" className="text-xs text-blue-600 underline">Review in Social Publishing</Link>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function IntelligencePage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [tab, setTab] = useState<'ideas' | 'trends' | 'sources'>('ideas')
  const [category, setCategory] = useState('')

  const sourcesQuery = useQuery({ queryKey: ['intel-sources'], queryFn: () => api<{ data: Source[] }>('/api/intelligence/sources') })
  const trendsQuery = useQuery({
    queryKey: ['intel-trends', category],
    queryFn: () => api<{ data: Trend[] }>(`/api/intelligence/trends${category ? `?category=${encodeURIComponent(category)}` : ''}`),
  })
  const ideasQuery = useQuery({ queryKey: ['intel-ideas'], queryFn: () => api<{ data: Idea[] }>('/api/intelligence/ideas') })

  const sources = sourcesQuery.data?.data || []
  const categories = Array.from(new Set(sources.map((s) => s.category)))

  const refresh = useMutation({
    mutationFn: () => api<{ data: { added: number; skipped: number; failed: number } }>('/api/intelligence/refresh', { method: 'POST' }),
    onSuccess: ({ data }) => {
      toast({
        title: data.failed ? 'Some feeds could not be refreshed' : `${data.added} new items fetched`,
        description: `${data.skipped} sources skipped during cooldown; ${data.failed} failed. ${data.failed ? 'Check Sources for details.' : ''}`,
        ...(data.failed ? { variant: 'destructive' as const } : {}),
      })
      queryClient.invalidateQueries({ queryKey: ['intel-sources'] })
      queryClient.invalidateQueries({ queryKey: ['intel-trends'] })
    },
    onError: (e: Error) => toast({ title: e.message, variant: 'destructive' } as any),
  })
  const generate = useMutation({
    mutationFn: () =>
      api<{ data: { created: number } }>('/api/intelligence/ideas', {
        method: 'POST',
        body: JSON.stringify({ category: category || undefined }),
      }),
    onSuccess: ({ data }) => {
      toast({ title: data.created ? `${data.created} ideas generated` : 'No new items to turn into ideas' })
      queryClient.invalidateQueries({ queryKey: ['intel-ideas'] })
      queryClient.invalidateQueries({ queryKey: ['intel-trends'] })
      setTab('ideas')
    },
    onError: (e: Error) => toast({ title: e.message, variant: 'destructive' } as any),
  })

  const tabs = [['ideas', 'Content ideas'], ['trends', 'Trends'], ['sources', 'Sources']] as const

  return (
    <div>
      <Header
        title="Content Intelligence"
        description="Get ideas for posts from news in your field, then turn them into drafts"
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
              {refresh.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
              Refresh feeds
            </Button>
            <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
              {generate.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
              Generate ideas
            </Button>
          </div>
        }
      />
      <div className="space-y-4 p-6">
        <div className="flex items-center gap-2 border-b">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3 py-2 text-sm ${tab === key ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'}`}
            >
              {label}
            </button>
          ))}
          <select className="ml-auto mb-1 rounded-md border p-1 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {tab === 'ideas' && <IdeasTab ideas={ideasQuery.data?.data || []} />}
        {tab === 'trends' && <TrendsTab trends={trendsQuery.data?.data || []} category={category} />}
        {tab === 'sources' && <SourcesTab sources={sources} />}
      </div>
    </div>
  )
}
