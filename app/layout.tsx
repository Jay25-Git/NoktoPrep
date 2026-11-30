import type { Metadata, Viewport } from 'next'
import { Anton, Inter } from 'next/font/google'
import './globals.css'

const font = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font' })
const display = Anton({ subsets: ['latin'], weight: '400', variable: '--display' })

export const metadata: Metadata = {
  title: 'NoktoPrep',
  description: 'Our shared daily planner',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${font.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  )
}
