import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import './marketing-theme.css'
import { Providers } from '@/components/providers'
import { SITE_DESCRIPTION, SITE_EMAIL, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: '%s | GrowZen AI' },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ['local business marketing', 'AI growth partner', 'AI automation for small business', 'local SEO', 'Google Business Profile', 'customer follow-up'],
  alternates: { canonical: '/', types: { 'application/rss+xml': '/blog/rss.xml' } },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: '/',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION },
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
