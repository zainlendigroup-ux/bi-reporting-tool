import './globals.css'
import type { Metadata } from 'next'
import Sidebar from '@/components/Sidebar'

export const metadata: Metadata = {
  title: 'Nexus BI | Enterprise Reporting',
  description: 'Advanced Business Intelligence Platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full bg-slate-50">
      <body className="h-full flex">
        <Sidebar />
        <main className="flex-1 ml-64 min-h-screen flex flex-col">
          {children}
        </main>
      </body>
    </html>
  )
}
