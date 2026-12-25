'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, Loader2, Sparkles, Star } from 'lucide-react'
import { plannerApi, sendJson } from '@/components/planner/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import type { Review, ReviewPage } from '@/lib/google-business/api'
import { MIN_POST_STARS } from '@/lib/google-business/limits'

const API = '/api/google-business/reviews'
const dateLabel = (iso: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')

function Stars({ count }: { count: number }) {
  return (
    <span className="flex" role="img" aria-label={`${count} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= count ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />)}
    </span>
  )
}

function ReviewCard({ review, canWrite, onChanged }: { review: Review; canWrite: boolean; onChanged: () => Promise<unknown> }) {
  const { toast } = useToast()
  const [text, setText] = useState<string | null>(null) // null = the reply box is closed
  const [busy, setBusy] = useState<'draft' | 'send' | 'remove' | 'post' | null>(null)
  const [postDay, setPostDay] = useState<string | null>(null)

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
  const write = () => run('draft', async () => setText((await sendJson<{ text: string }>(`${API}/draft`, 'POST', { id: review.id })).text))
  const send = () =>
    run('send', async () => {
      await sendJson(API, 'PUT', { id: review.id, comment: text, seen: { review: review.updatedAt, reply: review.reply?.updatedAt ?? null } })
      setText(null)
      toast({ title: 'Your reply was sent to Google' })
      await onChanged()
    })
  const remove = () =>
    run('remove', async () => {
      await plannerApi(`${API}?id=${encodeURIComponent(review.id)}`, { method: 'DELETE' })
      toast({ title: 'Your reply was removed from Google' })
      await onChanged()
    })
  const makePost = () => run('post', async () => setPostDay((await sendJson<{ day: string }>(`${API}/post`, 'POST', { id: review.id })).day))

  const spinner = (what: typeof busy) => busy === what && <Loader2 className="mr-2 h-4 w-4 animate-spin" />

  return (
    <li>
      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-gray-900">{review.author}</span>
            <Stars count={review.stars} />
            <span className="text-sm text-gray-500">{dateLabel(review.updatedAt)}</span>
          </div>
          <p className="whitespace-pre-line break-words text-sm text-gray-700">
            {review.comment || <span className="text-gray-500">No words, only stars.</span>}
          </p>

          {review.reply && text === null && (
            <div className="rounded-md bg-gray-50 p-3 text-sm">
              <p className="font-medium text-gray-900">Your reply</p>
              <p className="mt-1 whitespace-pre-line break-words text-gray-700">{review.reply.comment}</p>
              {review.reply.rejected && <p className="mt-2 text-red-700">Google did not accept this reply. Please change it and send it again.</p>}
            </div>
          )}

          {text !== null && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900" htmlFor={`reply-${review.id}`}>Check your reply</label>
              <textarea
                id={`reply-${review.id}`}
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <p className="text-xs text-gray-500">Nothing is sent until you press Send. Everyone on Google can see your reply.</p>
            </div>
          )}

          {canWrite && (
            <div className="flex flex-wrap gap-2">
              {text !== null ? (
                <>
                  <Button size="sm" disabled={busy !== null || !text.trim()} onClick={send}>{spinner('send')}Send reply</Button>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={write}>{spinner('draft')}Write another</Button>
                  <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setText(null)}>Cancel</Button>
                </>
              ) : review.reply ? (
                <>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setText(review.reply!.comment)}>Change reply</Button>
                  <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { if (confirm('Remove your reply from Google?')) remove() }}>{spinner('remove')}Remove</Button>
                </>
              ) : (
                <>
                  <Button size="sm" disabled={busy !== null} onClick={write}>
                    {spinner('draft') || <Sparkles className="mr-2 h-4 w-4" />}Write a reply for me
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setText('')}>Write my own</Button>
                </>
              )}
              {text === null && review.stars >= MIN_POST_STARS && review.comment && !postDay && (
                <Button size="sm" variant="ghost" disabled={busy !== null} onClick={makePost}>
                  {spinner('post') || <CalendarPlus className="mr-2 h-4 w-4" />}Make a social post
                </Button>
              )}
            </div>
          )}
          {postDay && (
            <p className="text-sm text-green-700" role="status">
              A post about this is in your planner for {dateLabel(`${postDay}T12:00:00`)}.{' '}
              <Link href="/dashboard/planner" className="font-medium underline">Check and approve it</Link>
            </p>
          )}
        </CardContent>
      </Card>
    </li>
  )
}

export function ReviewsPanel({ locationId, reviewLink, canWrite }: { locationId: string; reviewLink: string | null; canWrite: boolean }) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [onlyOpen, setOnlyOpen] = useState(false)
  const query = useInfiniteQuery({
    queryKey: ['google-reviews', locationId],
    queryFn: ({ pageParam }) => plannerApi<ReviewPage>(`${API}${pageParam ? `?page=${encodeURIComponent(pageParam)}` : ''}`),
    initialPageParam: '',
    getNextPageParam: (last) => last.next,
    refetchOnWindowFocus: false,
  })

  if (query.isLoading) return <Loader2 className="mx-auto mt-12 h-8 w-8 animate-spin text-gray-400" />
  if (!query.data) {
    return (
      <div className="py-12 text-center text-sm text-gray-600">
        <p>{(query.error as Error)?.message || 'Could not load your reviews.'}</p>
        <Button variant="outline" className="mt-4" onClick={() => query.refetch()}>Try again</Button>
      </div>
    )
  }

  const first = query.data.pages[0]
  const reviews = query.data.pages.flatMap((p) => p.reviews)
  const needsReply = (r: Review) => !r.reply || r.reply.rejected
  const shown = onlyOpen ? reviews.filter(needsReply) : reviews

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(reviewLink!)
      toast({ title: 'Link copied. Send it to customers to ask for a review.' })
    } catch {
      toast({ title: 'The link could not be copied', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {first.total === 0 ? 'No reviews yet' : `${first.average ? `${first.average.toFixed(1)} stars from ` : ''}${first.total} ${first.total === 1 ? 'review' : 'reviews'} on Google`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} className="rounded border-gray-300" />
            Only without a reply
          </label>
          {reviewLink && <Button size="sm" variant="outline" onClick={copyLink}>Copy review link</Button>}
        </div>
      </div>
      {shown.length === 0 && (
        <p className="rounded-md border border-dashed bg-white p-8 text-center text-sm text-gray-600">
          {reviews.length === 0 ? 'When customers review you on Google, their reviews show up here.' : 'All of these reviews have a reply.'}
        </p>
      )}
      <ul className="space-y-4">
        {shown.map((r) => (
          <ReviewCard key={r.id} review={r} canWrite={canWrite} onChanged={() => queryClient.invalidateQueries({ queryKey: ['google-reviews', locationId] })} />
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="text-center">
          <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {query.isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Show older reviews
          </Button>
        </div>
      )}
    </div>
  )
}
