import { Controls } from './controls'
import { WhatsAppWidget } from './whatsapp-widget'
import type { ReactNode } from 'react'
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="modulepreload" href="/site.js" />
        <link rel="stylesheet" href="/site.css" />
        <link rel="preload" href="/heading.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/body.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        {children}
        <WhatsAppWidget />
        <Controls />
      </body>
    </html>
  )
}
