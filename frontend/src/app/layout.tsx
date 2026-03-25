import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BueroApp — Public Official Accountability Tracker',
  description: 'Aggregating publicly available information about Indian public officials',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
