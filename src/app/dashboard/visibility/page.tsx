'use client'

import Link from 'next/link'
import { Header } from '@/components/layout/header'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { AiSection } from '@/components/visibility/ai-section'
import { MapsSection } from '@/components/visibility/maps-section'
import { LoadingOrError, useVisibility } from '@/components/visibility/shared'

export default function VisibilityPage() {
  const visibility = useVisibility()
  const data = visibility.query.data
  return (
    <>
      <Header title="Where you show up" description="See if new customers can find you" />
      <div className="mx-auto max-w-3xl space-y-10 p-4 sm:p-6">
        {!data ? <LoadingOrError query={visibility.query} /> : !data.profile ? (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <p className="font-semibold text-gray-900">First, tell us about your business</p>
              <p className="text-sm text-gray-600">We need to know what you do and where, so we can ask what your customers would ask.</p>
              <Link href="/dashboard/planner" className={buttonVariants()}>Add business details</Link>
            </CardContent>
          </Card>
        ) : (
          <>
            <AiSection data={data} running={visibility.isRunning('ai')} onRun={() => visibility.run('ai')} />
            {data.mapsOn && <MapsSection data={data} running={visibility.isRunning('maps')} onRun={(placeId, term) => visibility.run('maps', { placeId, term })} onError={visibility.failed} />}
          </>
        )}
      </div>
    </>
  )
}
