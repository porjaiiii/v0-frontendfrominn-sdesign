import type { Metadata, Viewport } from 'next'
import { preload } from 'react-dom'
import { Analytics } from '@vercel/analytics/next'
import { Providers } from '@/components/providers'
import './globals.css'

// Noto Sans Thai Looped is self-hosted: @font-face rules in globals.css, files in
// public/fonts. Preload the Thai and Latin subsets, which every page renders.
const FONT_PRELOADS = [
  '/fonts/noto-sans-thai-looped/thai-v16.woff2',
  '/fonts/noto-sans-thai-looped/latin-v16.woff2',
]

export const metadata: Metadata = {
  title: 'Digital Wasted Account',
  description: 'แอปพลิเคชันรีไซเคิลขยะและลดคาร์บอน สำหรับ LINE OA',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#157b03',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  for (const href of FONT_PRELOADS) {
    preload(href, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  }
  return (
    <html lang="th" className="bg-background" suppressHydrationWarning>
      <head>
        {/* preconnect ลด DNS + TLS handshake สำหรับ external origins ที่ใช้บ่อย */}
        <link rel="dns-prefetch" href="https://liff.line.me" />
        <link rel="dns-prefetch" href="https://profile.line-scdn.net" />
      </head>
      <body className="font-sans antialiased">
        <Providers>
          {children}
        </Providers>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
