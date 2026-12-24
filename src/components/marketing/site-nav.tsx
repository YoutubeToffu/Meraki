'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import s from './marketing.module.css'

export function SiteNav({ links, children }: { links: { label: string; href: string }[]; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <div className={s.navEnd} onKeyDown={(event) => event.key === 'Escape' && close()}>
      <nav id="site-nav" aria-label="Main navigation" className={`${s.navLinks} ${open ? s.open : ''}`}>
        {links.map((link) => <Link key={link.label} href={link.href} onClick={close}>{link.label}</Link>)}
        <Link href="/auth/login" onClick={close}>Sign in</Link>
        <Link href="/contact" onClick={close} className={`${s.btn} ${s.btnPrimary} ${s.navCta}`}>Let&apos;s Grow <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </nav>
      {children}
      <button type="button" className={s.menuToggle} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
        {open ? <X size={26} aria-hidden="true" /> : <Menu size={26} aria-hidden="true" />}
      </button>
    </div>
  )
}
