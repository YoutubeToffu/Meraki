import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import './marketing-theme.css'
import { Providers } from '@/components/providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL('https://growzenai.com'),
  openGraph: {
    type: 'website',
    siteName: 'GrowZen AI',
    title: 'GrowZen AI | Your AI Growth Partner for SaaS',
    description: 'We help AI-native startups turn great products into paying customers.',
  },
  title: 'GrowZen AI | Your AI Growth Partner for SaaS',
  description: 'GrowZen AI helps AI-native startups turn great products into paying customers with market intelligence, positioning, acquisition, content, conversion, and growth analytics.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.setAttribute('data-mk-theme',localStorage.getItem('gz-theme')==='light'?'light':'dark')}catch(e){}" }} />
      </head>
      <body className={inter.className}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
