'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { BUILD_POSTS, handOverWebsite, NO_WEBSITE } from '@/lib/planner/website-handover'
import s from './marketing.module.css'
import g from './grow/grow.module.css'

/** A box for the visitor's website. The plan itself is made on the Build my posts page. */
export function WebsiteStart() {
  const router = useRouter()
  const [website, setWebsite] = useState('')

  return (
    // Without JavaScript the browser opens the same page with the address filled in
    <form
      className={g.siteForm}
      action={BUILD_POSTS}
      onSubmit={(event) => {
        event.preventDefault()
        router.push(handOverWebsite(website.trim()))
      }}
    >
      <div className={g.siteBox}>
        <input name="website" aria-label="Your website address" placeholder="Enter your website" value={website} onChange={(e) => setWebsite(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="url" inputMode="url" maxLength={500} required />
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`}>Build my posts <ArrowRight size={18} aria-hidden="true" /></button>
      </div>
      <p className={g.siteNote}>Free. No account or card needed. <Link href={NO_WEBSITE}>I don&apos;t have a website</Link></p>
    </form>
  )
}
