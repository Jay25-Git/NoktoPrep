import type { Metadata, Viewport } from 'next'
import { Anton, Inter } from 'next/font/google'
import './globals.css'
import { themeBootScript } from '@/components/ThemeToggle'

const font = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font' })
const display = Anton({ subsets: ['latin'], weight: '400', variable: '--display' })

export const metadata: Metadata = {
  title: 'NoktoPrep',
  description: 'Our shared daily planner',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0c0c14' },
  ] }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${font.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* Static script (no user data): applies the saved light/dark theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
