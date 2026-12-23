'use client'
import { useEffect } from 'react'
export function Controls() {
  useEffect(() => {
    if (document.querySelector('script[src="/site.js"]')) return
    const script = document.createElement('script')
    script.type = 'module'
    script.src = '/site.js'
    document.body.append(script)
  }, [])
  return null
}
