import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Header } from '@/components/layout/header'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { promotionReport, REPORT_DAYS, type PromotionRow } from '@/lib/promotions'
import { isSiteOwner } from '@/lib/site-owner'
import { LinkMaker } from './link-maker'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Promotions' }

const NAMES: Record<string, string> = { direct: 'Typed the address, or unknown', 'shared-plan': 'Opened a shared plan', other: 'Everything else' }

export default async function PromotionsPage() {
  if (!(await isSiteOwner())) notFound()
  let rows: PromotionRow[] | null = null
  try {
    rows = await promotionReport()
  } catch (err) {
    console.error('Could not read the promotion counts:', err)
  }
  return (
    <>
      <Header title="Promotions" description={`Where visitors came from in the last ${REPORT_DAYS} days, and what they did.`} />
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        <Card>
          <CardContent className="p-0">
            {rows === null ? <p className="p-6 text-sm text-gray-600">The counts are not available. The PromotionCount table may not be added to the database yet.</p>
              : rows.length === 0 ? <p className="p-6 text-sm text-gray-600">No visits counted yet.</p>
              : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b text-left text-gray-500">
                      <tr>
                        <th className="p-4 font-medium">Came from</th>
                        <th className="p-4 text-right font-medium">Visits</th>
                        <th className="p-4 text-right font-medium">Plans made</th>
                        <th className="p-4 text-right font-medium">Sign-ups</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rows.map((row) => (
                        <tr key={row.source}>
                          <td className="p-4 font-medium text-gray-900">{NAMES[row.source] ?? row.source}</td>
                          <td className="p-4 text-right tabular-nums">{row.visit}</td>
                          <td className="p-4 text-right tabular-nums">{row.plan}</td>
                          <td className="p-4 text-right tabular-nums">{row.signup}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </CardContent>
        </Card>
        <LinkMaker />
        <Card>
          <CardContent className="space-y-3 p-6">
            <h2 className="font-semibold text-gray-900">Send a business its own posts</h2>
            <p className="text-sm text-gray-600">Enter their website, wait for the plan, then share its link. The link works for 14 days.</p>
            <Link href="/build-my-posts" className={buttonVariants({ size: 'sm' })}>Make a plan to share</Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
