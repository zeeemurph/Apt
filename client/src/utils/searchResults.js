// Shared by the database-backed page and the design preview.
export const emptyFilters = { propertyType: [], listingType: [], furnished: [], laundry: [], utilities: [], parking: [], petsAllowed: [], ranges: null, distance: null }

export async function loadSearch(api, params, { signal } = {}) {
  const query = new URLSearchParams(params)
  query.delete('previewState')
  query.delete('includeMap')
  if (Number(query.get('page') ?? 1) === 1) query.set('includeMap', 'true')
  if (!query.has('pageSize')) query.set('pageSize', '6')
  const [results, filters] = await Promise.all([
    api(`/api/properties/search?${query}`, { signal }),
    api('/api/properties/filters', { signal }),
  ])
  return { results, filters }
}

export function canMapListing({ mapStatus, coordinates }) {
  return mapStatus === 'resolved' && !!coordinates
    && Number.isFinite(coordinates.latitude) && Math.abs(coordinates.latitude) <= 90
    && Number.isFinite(coordinates.longitude) && Math.abs(coordinates.longitude) <= 180
}

export function groupMapListings(listings) {
  const groups = new Map()
  for (const listing of listings) {
    if (!canMapListing(listing)) continue
    const point = listing.coordinates
    const key = `${point.latitude},${point.longitude}`
    if (!groups.has(key)) groups.set(key, { coordinates: point, listings: [] })
    groups.get(key).listings.push(listing)
  }
  return [...groups.values()]
}

// Keep already displayed cards stable when adjacent API pages overlap.
export function appendSearchPage(previous, incoming) {
  const seen = new Set(previous.results.items.map((item) => item._id))
  const added = incoming.results.items.filter((item) => {
    if (seen.has(item._id)) return false
    seen.add(item._id)
    return true
  })
  return { ...incoming, results: { ...incoming.results,
    ...(previous.results.map && { map: previous.results.map, mapScope: previous.results.mapScope }),
    items: [...previous.results.items, ...added],
  } }
}
