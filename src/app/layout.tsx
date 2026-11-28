import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import './marketing-theme.css'
import { Providers } from '@/components/providers'
import { SITE_DESCRIPTION, SITE_EMAIL, SITE_NAME, SITE_URL } from '@/lib/site'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'GrowZen AI | Your AI Growth Partner for SaaS', template: '%s | GrowZen AI' },
  description: 'GrowZen AI helps SaaS and AI startups win customers with market research, positioning, outreach, content, and conversion, in a 30-day Growth Sprint.',
  applicationName: SITE_NAME,
  keywords: ['SaaS growth agency', 'AI growth partner', 'SaaS customer acquisition', 'AI marketing for startups', 'startup positioning', '30-day growth sprint'],
  alternates: { canonical: '/', types: { 'application/rss+xml': '/blog/rss.xml' } },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: '/',
    title: 'GrowZen AI | Your AI Growth Partner for SaaS',
    description: 'We help AI-native startups turn great products into paying customers.',
  },
  twitter: { card: 'summary_large_image', title: 'GrowZen AI | Your AI Growth Partner for SaaS', description: 'We help AI-native startups turn great products into paying customers.' },
}

const organizationJsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    email: SITE_EMAIL,
    description: SITE_DESCRIPTION,
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
]

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.setAttribute('data-mk-theme',localStorage.getItem('gz-theme')==='light'?'light':'dark')}catch(e){}" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      </head>
      <body className={inter.className}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
