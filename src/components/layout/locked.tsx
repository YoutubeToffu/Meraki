import Link from 'next/link'
import { Lock } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { productOf, PRODUCTS, type Area } from '@/lib/products'

/** Shown in place of a page that belongs to a product the workspace has not bought. */
export function Locked({ area }: { area: Area }) {
  const product = productOf(area)
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <Lock className="mx-auto h-8 w-8 text-gray-400" />
      <h1 className="mt-4 text-lg font-semibold text-gray-900">
        {product ? `This page is part of ${PRODUCTS[product].name}` : 'This page is not part of your account'}
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        {product ? 'You can see what it does and what it costs under More tools.' : 'Your posts are in the planner.'}
      </p>
      <Link href={product ? '/dashboard/tools' : '/dashboard/planner'} className={buttonVariants({ className: 'mt-6' })}>
        {product ? 'See More tools' : 'Go to the planner'}
      </Link>
    </div>
  )
}
