// Shared by the database-backed page and the design preview.
export const emptyFilters = { propertyType: [], listingType: [], furnished: [], laundry: [], utilities: [], parking: [], petsAllowed: [], ranges: null, distance: null }

export async function loadSearch(api, params, { signal } = {}) {
  const query = new URLSearchParams(params)
  query.delete('previewState')
  if (!query.has('pageSize')) query.set('pageSize', '6')
  const [results, filters] = await Promise.all([
    api(`/api/properties/search?${query}`, { signal }),
    api('/api/properties/filters', { signal }),
  ])
  return { results, filters }
}

export function groupMapListings(listings) {
  const groups = new Map()
  for (const listing of listings) {
    const point = listing.coordinates
    if (listing.mapStatus !== 'resolved' || !point || !Number.isFinite(point.latitude) || Math.abs(point.latitude) > 90 || !Number.isFinite(point.longitude) || Math.abs(point.longitude) > 180) continue
    const key = `${point.latitude},${point.longitude}`
    if (!groups.has(key)) groups.set(key, { coordinates: point, listings: [] })
    groups.get(key).listings.push(listing)
  }
  return [...groups.values()]
}
