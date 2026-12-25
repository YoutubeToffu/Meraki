'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Images, Loader2, Lock, Pencil, Sparkles } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { BuyButton } from '@/components/planner/buy-button'
import { BusinessForm, emptyProfile } from '@/components/planner/business-form'
import { ConnectPanel } from '@/components/planner/connect-panel'
import { PostEditor } from '@/components/planner/post-editor'
import { pictureUrl, plannerApi, postState, sendJson, STATE_LABELS, type PlanItem, type PlannerData, type Profile } from '@/components/planner/types'
import { WebsiteStep } from '@/components/planner/website-step'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { PLANNER_LABELS } from '@/lib/planner/platforms'

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })

function WritingCard({ posts }: { posts: string }) {
  return (
    <Card className="mx-auto max-w-xl">
      <CardContent className="flex flex-col items-center gap-3 p-10 text-center" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="font-semibold text-gray-900">Planning your next 30 days</p>
        <p className="text-sm text-gray-600">We are choosing topics and writing {posts}. This takes about a minute.</p>
      </CardContent>
    </Card>
  )
}

export default function PlannerPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [found, setFound] = useState<Partial<Profile> | null>(null) // details read from the website
  const [editing, setEditing] = useState(false)
  const [writing, setWriting] = useState(false)
  const [approving, setApproving] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const router = useRouter()

  const query = useQuery({
    queryKey: ['planner'],
    queryFn: () => plannerApi<PlannerData>('/api/planner/plan'),
    // Another tab, or a reload, may have started the writing
    refetchInterval: (q) => (q.state.data?.generating ? 4000 : false),
  })
  const data = query.data
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['planner'] })
  const message = (title: string, failed = false) => toast({ title, variant: failed ? 'destructive' : 'default' })

  // Result of a one-click connect: ?connected=N or ?connectError=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('connected')
    const connectError = params.get('connectError')
    if (connected) toast({ title: 'Account connected' })
    if (connectError) toast({ title: connectError, variant: 'destructive' })
    if (connected || connectError) window.history.replaceState(null, '', window.location.pathname)
  }, [toast])

  const writePlan = async () => {
    setWriting(true)
    try {
      await plannerApi('/api/planner/plan', { method: 'POST' })
    } catch (err) {
      message((err as Error).message, true)
    } finally {
      await refresh()
      setWriting(false)
    }
  }

  // Back from Stripe: switch the plan on, then write the rest of the month
  useEffect(() => {
    const session = new URLSearchParams(window.location.search).get('checkout')
    if (!session) return
    window.history.replaceState(null, '', window.location.pathname)
    setWriting(true)
    sendJson('/api/billing/checkout', 'PUT', { session })
      .then(() => {
        toast({ title: 'Thank you. Your plan is on.' })
        router.refresh() // the menu is chosen on the server
      })
      .then(() => writePlan())
      .catch((err) => {
        toast({ title: (err as Error).message, variant: 'destructive' })
        setWriting(false)
      })
    // Runs once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const approveAll = async () => {
    setApproving(true)
    try {
      const result = await sendJson<{ approved: number; moved: number; problems: string[] }>('/api/planner/approve', 'POST', { ids: 'all' })
      message(result.problems.length ? `${result.approved} approved. ${result.problems.length} need a change first.` : `${result.approved} posts approved`)
    } catch (err) {
      message((err as Error).message, true)
    } finally {
      await refresh()
      setApproving(false)
    }
  }

  const chooseAccounts = async (accountIds: string[]) => {
    try {
      await sendJson('/api/planner/profile', 'PATCH', { accountIds })
      await refresh()
    } catch (err) {
      message((err as Error).message, true)
    }
  }

  const body = () => {
    if (query.isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
    if (!data) {
      return (
        <div className="py-12 text-center text-sm text-gray-600">
          <p>{(query.error as Error)?.message || 'Could not load your planner.'}</p>
          <Button variant="outline" className="mt-4" onClick={() => query.refetch()}>Try again</Button>
        </div>
      )
    }
    if (writing || data.generating) return <WritingCard posts={data.paid ? 'your posts' : `your first ${data.freePosts} posts`} />

    if (!data.profile && !found) return <WebsiteStep onDone={setFound} />
    if (!data.profile || editing) {
      const initial = data.profile ?? { ...emptyProfile(data.organizationName), ...found, name: found?.name || data.organizationName }
      return (
        <BusinessForm
          initial={initial}
          photoIds={data.photoIds}
          submitLabel={data.hasPlan ? 'Save' : 'Plan my 30 days'}
          onPhotosChanged={refresh}
          onCancel={data.profile ? () => setEditing(false) : undefined}
          onSaved={async () => {
            await refresh()
            setEditing(false)
            if (!data.hasPlan) writePlan()
          }}
        />
      )
    }
    if (!data.hasPlan) {
      return (
        <Card className="mx-auto max-w-xl">
          <CardContent className="space-y-4 p-8 text-center">
            <p className="font-semibold">Your details are saved. Your posts are not written yet.</p>
            <Button onClick={writePlan}><Sparkles className="mr-2 h-4 w-4" />Plan my 30 days</Button>
          </CardContent>
        </Card>
      )
    }
    return <PlanView data={data} approving={approving} onApproveAll={approveAll} onOpen={setOpenId} onWrite={writePlan} onChooseAccounts={chooseAccounts} onError={(m) => message(m, true)} />
  }

  const open = data?.items.find((i) => i.id === openId)
  return (
    <>
      <Header
        title="Social Planner"
        description="A month of posts for your business, ready for you to approve"
        action={data?.profile && data.hasPlan && !editing && data.role !== 'VIEWER' ? (
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="mr-2 h-4 w-4" />Business details</Button>
        ) : undefined}
      />
      <div className="p-4 sm:p-6">{body()}</div>
      {data && open && <PostEditor key={open.id} item={open} data={data} onClose={() => setOpenId(null)} onChanged={refresh} onMessage={message} />}
    </>
  )
}

function PlanView({ data, approving, onApproveAll, onOpen, onWrite, onChooseAccounts, onError }: {
  data: PlannerData
  approving: boolean
  onApproveAll: () => void
  onOpen: (id: string) => void
  onWrite: () => void
  onChooseAccounts: (ids: string[]) => void
  onError: (message: string) => void
}) {
  const states = data.items.map((i) => postState(i, data.automaticPublishing))
  const count = (state: string) => states.filter((s) => s === state).length
  const toReview = count('review')
  const waiting = count('approved') + count('missed')
  const timezone = data.profile!.timezone
  const lastDay = Math.max(0, ...data.items.map((i) => new Date(i.post.scheduledAt || 0).getTime()))
  const runningOut = data.paid && data.topics.length === 0 && lastDay < Date.now() + 7 * 24 * 60 * 60 * 1000
  const unconnected = data.profile!.platforms.filter((p) => !data.chosenAccounts[p])
  const replaceDrafts = () => {
    if (toReview === 0 || window.confirm(`This replaces the ${toReview} posts you have not approved. Approved posts stay.`)) onWrite()
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-semibold text-gray-900">
              {toReview > 0 ? `${toReview} post${toReview === 1 ? '' : 's'} to review` : 'Every written post is approved'}
            </p>
            <p className="text-sm text-gray-600">
              {toReview > 0 ? 'Open a post to change it, or approve them all. Nothing goes out without your approval.'
                : !data.paid ? 'Next, get the rest written and start posting.'
                : unconnected.length > 0 ? `Connect ${unconnected.map((p) => PLANNER_LABELS[p]).join(', ')} so posts can go out there.`
                : data.automaticPublishing ? 'Your posts go out by themselves on their day.'
                : 'Automatic posting is not switched on yet. Open a post and press "Post now" on its day.'}
              {count('published') > 0 && ` ${count('published')} posted so far.`}
              {count('failed') > 0 && ` ${count('failed')} failed and need a look.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.role === 'OWNER' && toReview > 0 && (
              <Button onClick={onApproveAll} disabled={approving}>
                {approving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}Approve all
              </Button>
            )}
            {data.paid && data.role !== 'VIEWER' && (
              <Button variant={runningOut || data.topics.length ? 'default' : 'outline'} onClick={data.topics.length ? onWrite : replaceDrafts}>
                <Sparkles className="mr-2 h-4 w-4" />
                {data.topics.length ? `Write the other ${data.topics.length === 1 ? 'post' : `${data.topics.length} posts`}` : 'Plan the next 30 days'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {!data.paid && data.topics.length > 0 && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="font-semibold text-blue-900">Your first {data.items.length} posts are written. {data.topics.length} more are planned.</p>
              <p className="text-sm text-blue-800">Get every post written with its picture, connect your accounts and get a new plan each month.</p>
            </div>
            <BuyButton product="social" open={data.checkoutOpen} onError={onError} label="Get all my posts" />
          </CardContent>
        </Card>
      )}

      {data.paid && (unconnected.length > 0 || data.accounts.length > 0) && <ConnectPanel data={data} onChoose={onChooseAccounts} />}

      {data.items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((item, i) => <PostTile key={item.id} item={item} state={states[i]} timezone={timezone} onOpen={() => onOpen(item.id)} />)}
        </div>
      )}

      {data.topics.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold text-gray-900">{data.paid ? 'Still to write' : 'Coming up in your plan'}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.topics.map((t) => (
              <li key={t.day} className="flex items-start gap-3 rounded-lg border bg-white p-3 text-sm">
                {!data.paid && <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />}
                <span className="min-w-0">
                  <span className="block text-xs text-gray-500">{dayLabel(t.day)} · {t.theme}</span>
                  <span className="block font-medium text-gray-800">{t.headline}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.items.length > 0 && waiting > 0 && <p className="text-xs text-gray-500">Times are in {timezone.replace(/_/g, ' ')}.</p>}
    </div>
  )
}

function PostTile({ item, state, timezone, onOpen }: { item: PlanItem; state: keyof typeof STATE_LABELS; timezone: string; onOpen: () => void }) {
  const text = item.platforms.map((p) => item.texts[p]).find(Boolean)
  const names = (platforms: PlanItem['platforms']) => platforms.map((p) => PLANNER_LABELS[p]).join(' · ')
  // Once a post is out, name only the places it reached
  const reached = item.post.targets.filter((t) => t.status === 'PUBLISHED').map((t) => t.account.platform)
  const notReached = item.platforms.filter((p) => !reached.includes(p))
  return (
    <button type="button" onClick={onOpen} className="flex flex-col overflow-hidden rounded-lg border bg-white text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
      {item.cardId && (
        <span className="relative block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pictureUrl(item.cardId, item.pictureVersion)} alt={item.headline} loading="lazy" className="aspect-square w-full bg-gray-100 object-cover" />
          {!!item.card?.slides?.length && (
            <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-xs font-medium text-white"><Images className="h-3.5 w-3.5" />{item.card.slides.length + 1} pictures</span>
          )}
        </span>
      )}
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-gray-500">
            {item.post.scheduledAt && new Date(item.post.scheduledAt).toLocaleString(undefined, { timeZone: timezone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATE_LABELS[state].style}`}>{STATE_LABELS[state].label}</span>
        </span>
        <span className="line-clamp-3 text-sm text-gray-700">{text}</span>
        <span className="mt-auto text-xs text-gray-400">
          {reached.length ? `Posted on ${names(reached)}` : names(item.platforms)}
          {reached.length > 0 && notReached.length > 0 && <span className="block text-amber-700">Not posted on {names(notReached)}</span>}
        </span>
      </span>
    </button>
  )
}
