export function planningLabel(path: string) {
  if (path === '/destinations/kilimanjaro' || path === '/destinations/mount-meru-trekking-tours' ||
      /^\/mt-kilimanjaro(?:\/|$)/.test(path)) return 'Plan my climb'
  if (path === '/destinations/zanzibar' || path === '/tanzania-safari-experiences/beach-holidays') return 'Plan my stay'
  if (/^\/day-trips(?:\/|$)/.test(path)) return 'Plan a day trip'
  if (path === '/' || /^\/(?:safaris|destinations\/[^/]+|tanzania-safari-itineraries|tanzania-safari-experiences)(?:\/|$)/.test(path))
    return 'Plan my safari'
  return 'Plan my trip'
}
