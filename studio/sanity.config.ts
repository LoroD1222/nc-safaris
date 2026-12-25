import { createPreviewSecret } from '@sanity/preview-url-secret/create-secret'
import { urlSearchParamPreviewPathname, urlSearchParamPreviewSecret } from '@sanity/preview-url-secret'
import { createElement, useState } from 'react'
import { defineConfig, useClient, type DocumentActionComponent } from 'sanity'
import { structureTool } from 'sanity/structure'
import { schemaTypes } from './schemaTypes/itinerary'
import { apiVersion, framedPath, pathPattern } from '../sanity/itinerary-fields.mjs'

const projectId = process.env.SANITY_STUDIO_PROJECT_ID
const dataset = process.env.SANITY_STUDIO_DATASET
const previewSite = process.env.SANITY_STUDIO_PREVIEW_SITE

if (!projectId || !dataset) throw new Error('Set SANITY_STUDIO_PROJECT_ID and SANITY_STUDIO_DATASET before starting Studio.')

const PreviewDraft: DocumentActionComponent = ({ draft, published, onComplete }) => {
  const client = useClient({ apiVersion })
  const [error, setError] = useState('')
  const path = String((draft ?? published)?.path ?? '')
  return {
    label: 'Preview itinerary',
    disabled: !previewSite || (path !== framedPath && !pathPattern.test(path)),
    dialog: error ? {
      type: 'dialog', header: 'Itinerary preview', onClose: () => { setError(''); onComplete() },
      content: createElement('p', { style: { padding: '0 16px 16px' } }, error),
    } : null,
    onHandle: async () => {
      const tab = window.open('about:blank', '_blank')
      if (!tab) {
        setError('Allow pop-ups to open your itinerary preview.')
        return
      }
      tab.opener = null
      try {
        const { secret } = await createPreviewSecret(client, 'nc-safaris-studio', window.location.origin)
        const url = new URL('/api/sanity/preview/', previewSite)
        url.searchParams.set(urlSearchParamPreviewSecret, secret)
        url.searchParams.set(urlSearchParamPreviewPathname, path + '/')
        tab.location.replace(url)
        onComplete()
      } catch {
        tab.close()
        setError('Could not open the draft preview. Check your Studio permissions and the preview site settings.')
      }
    },
  }
}

export default defineConfig({
  name: 'nc-safaris',
  title: 'NC Safaris',
  projectId,
  dataset,
  plugins: [structureTool({
    structure: S => S.list().title('NC Safaris').items([
      S.documentTypeListItem('itinerary').title('Itineraries'),
      S.documentTypeListItem('accommodation').title('Accommodations'),
    ]),
  })],
  schema: { types: schemaTypes },
  document: { actions: (actions, { schemaType }) => schemaType === 'itinerary' && previewSite ? [...actions, PreviewDraft] : actions },
})
