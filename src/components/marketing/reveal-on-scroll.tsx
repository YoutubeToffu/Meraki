'use client'

import { useEffect } from 'react'

/** Fades in [data-reveal] elements that start below the first screen. Without JavaScript they are simply visible. */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-reveal', 'show')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.12 })
    const waiting = Array.from(document.querySelectorAll('[data-reveal]')).filter((el) => el.getBoundingClientRect().top > window.innerHeight)
    for (const el of waiting) {
      el.setAttribute('data-reveal', 'wait')
      observer.observe(el)
    }
    return () => {
      observer.disconnect()
      for (const el of waiting) el.setAttribute('data-reveal', 'show')
    }
  }, [])

  return null
}
