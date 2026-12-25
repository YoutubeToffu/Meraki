import { Lock } from 'lucide-react'
import type { TrialView } from '@/lib/planner/trial'

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })

/** The written posts, the panel beside them and the topics still to come. */
export function PlanPosts({ plan, pictures, children }: { plan: TrialView; pictures: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 grid items-start gap-x-8 gap-y-10 lg:grid-cols-[1fr_340px]">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {plan.posts.map((post, i) => (
          <article key={post.day} className="overflow-hidden rounded-2xl border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${pictures}/${i}`} alt={post.headline} className="aspect-square w-full bg-gray-100 object-cover" />
            <div className="space-y-2 p-4">
              <p className="text-xs font-medium text-gray-500">{dayLabel(post.day)}</p>
              <p className="whitespace-pre-line break-words text-sm text-gray-700">{Object.values(post.texts)[0]}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="space-y-4 lg:sticky lg:top-6 lg:row-span-2">{children}</div>
      <section>
        <h2 className="text-xl">Coming up</h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {plan.topics.map((topic) => (
            <li key={topic.day} className="flex items-start gap-3 rounded-xl border p-3 text-sm">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span className="min-w-0">
                <span className="block text-xs text-gray-500">{dayLabel(topic.day)} · {topic.theme}</span>
                <span className="block font-medium text-gray-800">{topic.headline}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
