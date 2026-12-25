'use client'

import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PLANNER_LABELS, type PlannerPlatform } from '@/lib/planner/platforms'
import type { PlannerData } from './types'

// One row per network the posts are written for: connect it, or pick between several accounts.
export function ConnectPanel({ data, onChoose }: { data: PlannerData; onChoose: (accountIds: string[]) => void }) {
  if (!data.profile) return null
  const canManage = data.role === 'OWNER' || data.role === 'ADMIN'

  const choose = (platform: PlannerPlatform, id: string) => {
    const others = Object.entries(data.chosenAccounts).filter(([p]) => p !== platform).map(([, accountId]) => accountId!)
    onChoose([...others, id])
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div>
          <h2 className="font-semibold text-gray-900">Connect your accounts</h2>
          <p className="text-sm text-gray-600">You sign in on the network itself. We never see your password.</p>
        </div>
        <ul className="divide-y rounded-md border">
          {data.profile.platforms.map((p) => {
            const accounts = data.accounts.filter((a) => a.platform === p)
            const chosen = accounts.find((a) => a.id === data.chosenAccounts[p])
            const connectHref = `/api/social/oauth/connect?platform=${p}&from=planner`
            const canConnect = canManage && data.connectable.includes(p)
            return (
              <li key={p} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="w-20 font-medium">{PLANNER_LABELS[p]}</span>
                {accounts.length > 1 ? (
                  <select aria-label={`${PLANNER_LABELS[p]} account to post to`} className="min-w-0 flex-1 rounded-md border px-2 py-1.5" value={chosen?.id || ''} disabled={!canManage} onChange={(e) => choose(p, e.target.value)}>
                    <option value="" disabled>Choose where to post</option>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.displayName}</option>)}
                  </select>
                ) : chosen ? (
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-gray-700"><CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" /><span className="truncate">{chosen.displayName}</span></span>
                ) : (
                  <span className="flex-1 text-gray-500">{data.connectable.includes(p) ? 'Not connected' : 'Coming soon'}</span>
                )}
                {canConnect && (!chosen || chosen.status !== 'CONNECTED') && accounts.length <= 1 && (
                  <Button size="sm" onClick={() => { window.location.href = connectHref }}>{chosen ? 'Reconnect' : 'Connect'}</Button>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
