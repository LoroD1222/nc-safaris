import { validatePreviewUrl } from '@sanity/preview-url-secret'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { framedPath, pathPattern } from '../../../../sanity/itinerary-model.mjs'
import { previewClient } from '../../../../sanity/itineraries'

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }

export async function GET(request: Request) {
  const client = previewClient()
  if (!client) return new Response('Preview is unavailable', { status: 404, headers })
  const result = await validatePreviewUrl(client, request.url).catch(() => null)
  const path = result?.redirectTo?.replace(/\/$/, '')
  if (!result?.isValid || !path || (path !== framedPath && !pathPattern.test(path)))
    return new Response('Invalid or expired preview link', { status: 401, headers })
  const mode = await draftMode()
  mode.enable()
  redirect(path + '/')
}
