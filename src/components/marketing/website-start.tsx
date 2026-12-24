'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { BUILD_POSTS, handOverWebsite } from '@/lib/planner/website-handover'
import s from './marketing.module.css'

/** The box on the home page. The plan itself is made on the Build my posts page. */
export function WebsiteStart() {
  const router = useRouter()
  const [website, setWebsite] = useState('')

  return (
    // Without JavaScript the browser opens the same page with the address filled in
    <form
      className={s.siteForm}
      action={BUILD_POSTS}
      onSubmit={(event) => {
        event.preventDefault()
        router.push(handOverWebsite(website.trim()))
      }}
    >
      <div className={s.siteBox}>
        <input name="website" aria-label="Your website address" placeholder="Enter your website" value={website} onChange={(e) => setWebsite(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="url" inputMode="url" maxLength={500} required />
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>Build my posts <ArrowRight size={18} aria-hidden="true" /></button>
      </div>
      <p className={s.siteNote}>
        A month planned, first 3 posts written free. No account needed to see them. <Link href={BUILD_POSTS}>I don&apos;t have a website</Link>
      </p>
    </form>
  )
}
