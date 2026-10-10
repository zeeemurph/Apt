// Synthetic review data in the search API's shape. No backend calls or real listings.
const photo = (id) => ({ url: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=80` })
const defaults = {
  address: 'Sample listing · State College, PA', listingType: 'entire', bedrooms: 2, bathrooms: 1,
  availableFrom: '2027-01-01', availableUntil: '2027-08-01', utilities: ['water', 'internet'],
  parking: false, petsAllowed: false, furnished: 'yes', laundry: 'in-building',
  verificationStatus: 'unresolved', mapStatus: 'resolved',
}
const records = [
  { name: 'Beaver Avenue House', propertyType: 'house', pricePerMonth: 1200, bedrooms: 3, parking: true, latitude: 40.7904, longitude: -77.8617, miles: 0.4, image: 'photo-1522708323590-d24dbb6b0267' },
  { name: 'College Avenue Loft', propertyType: 'apartment', pricePerMonth: 1450, latitude: 40.7941, longitude: -77.8569, miles: 0.3, image: 'photo-1560448204-e02f11c3d0e2' },
  { name: 'A Room on Foster', propertyType: 'house', listingType: 'room', pricePerMonth: 850, bedrooms: 1, latitude: 40.7889, longitude: -77.8563, miles: 0.6, image: 'photo-1505693416388-ac5ce068fe85' },
  { name: 'The Allen Street Flat', propertyType: 'apartment', pricePerMonth: 1100, petsAllowed: true, latitude: 40.7913, longitude: -77.8595, miles: 0.4, image: 'photo-1600210492486-724fe5c67fb0' },
  { name: 'College Avenue Studio', propertyType: 'apartment', pricePerMonth: 975, bedrooms: 0, latitude: 40.7941, longitude: -77.8569, miles: 0.3, image: 'photo-1493809842364-78817add7ffb' },
  { name: 'Parkside Townhouse', propertyType: 'townhouse', pricePerMonth: 1300, bedrooms: 3, parking: true, furnished: 'partially', laundry: 'in-unit', mapStatus: 'unresolved', miles: null },
  { name: 'A Quiet Place on Pugh', propertyType: 'condo', pricePerMonth: 1250, bedrooms: 2, latitude: 40.7877, longitude: -77.8548, miles: 0.7, image: 'photo-1522708323590-d24dbb6b0267' },
  { name: 'Southside Shared House', propertyType: 'house', listingType: 'room', pricePerMonth: 725, bedrooms: 1, parking: true, furnished: 'no', laundry: 'none', latitude: 40.7859, longitude: -77.8613, miles: 0.8, image: 'photo-1505693416388-ac5ce068fe85' },
]
export const previewListings = records.map(({ latitude, longitude, miles, image, ...record }, index) => ({
  ...defaults, ...record, _id: `00000000000000000000000${index + 1}`,
  photos: image ? [photo(image)] : [],
  coordinates: latitude === undefined ? null : { latitude, longitude },
  distance: miles === null ? null : { miles, method: 'straight_line', reference: { name: 'Old Main', latitude: 40.796, longitude: -77.863 } },
}))

export function previewFilters(records = previewListings) {
  const fields = ['propertyType', 'listingType', 'furnished', 'laundry', 'utilities', 'parking', 'petsAllowed']
  const result = { scope: 'all_available' }
  for (const field of fields) {
    const counts = new Map()
    for (const record of records) {
      for (const value of new Set(Array.isArray(record[field]) ? record[field] : [record[field]])) {
        if (value !== null && value !== undefined) counts.set(value, (counts.get(value) ?? 0) + 1)
      }
    }
    result[field] = [...counts].sort(([a], [b]) => String(a).localeCompare(String(b))).map(([value, count]) => ({ value, count }))
  }
  result.ranges = records.length ? {
    minPrice: Math.min(...records.map((r) => r.pricePerMonth)), maxPrice: Math.max(...records.map((r) => r.pricePerMonth)),
    minBedrooms: Math.min(...records.map((r) => r.bedrooms)), maxBedrooms: Math.max(...records.map((r) => r.bedrooms)),
    minBathrooms: Math.min(...records.map((r) => r.bathrooms)), maxBathrooms: Math.max(...records.map((r) => r.bathrooms)),
    availableFrom: records.map((r) => r.availableFrom).sort()[0], availableUntil: records.map((r) => r.availableUntil).sort().at(-1),
  } : null
  const distances = records.filter((r) => r.mapStatus === 'resolved' && r.distance).map((r) => r.distance.miles)
  result.distance = distances.length ? { min: Math.min(...distances), max: Math.max(...distances), unit: 'miles', method: 'straight_line', reference: 'Old Main' } : null
  return result
}

export function searchPreview(params, records = previewListings) {
  const query = (params.get('q') ?? '').trim().toLowerCase()
  let items = records.filter((r) => (!query || `${r.name} ${r.address}`.toLowerCase().includes(query)))
  for (const field of ['propertyType', 'listingType', 'furnished', 'laundry', 'utilities']) {
    if (params.get(field)) {
      const selected = params.get(field).split(',')
      items = items.filter((r) => field === 'utilities' ? selected.every((v) => r.utilities.includes(v)) : selected.includes(r[field]))
    }
  }
  for (const field of ['parking', 'petsAllowed']) {
    if (params.has(field)) items = items.filter((r) => r[field] === (params.get(field) === 'true'))
  }
  for (const [key, field, minimum] of [['minPrice', 'pricePerMonth', true], ['maxPrice', 'pricePerMonth', false], ['minBedrooms', 'bedrooms', true], ['minBathrooms', 'bathrooms', true]]) {
    if (params.get(key)) items = items.filter((r) => minimum ? r[field] >= Number(params.get(key)) : r[field] <= Number(params.get(key)))
  }
  if (params.get('maxDistance')) items = items.filter((r) => r.mapStatus === 'resolved' && r.distance && r.distance.miles <= Number(params.get('maxDistance')))
  if (params.get('availableFrom')) items = items.filter((r) => r.availableFrom <= params.get('availableFrom'))
  if (params.get('availableUntil')) items = items.filter((r) => r.availableUntil >= params.get('availableUntil'))
  const sort = params.get('sort') ?? 'newest'
  items.sort((a, b) => {
    const delta = sort === 'price_asc' ? a.pricePerMonth - b.pricePerMonth
      : sort === 'price_desc' ? b.pricePerMonth - a.pricePerMonth
        : sort === 'distance_asc' ? (a.distance?.miles ?? Infinity) - (b.distance?.miles ?? Infinity) : 0
    return delta || a._id.localeCompare(b._id)
  })
  if (params.get('previewState') === 'empty') items = []
  const page = Math.max(1, Math.min(10000, Math.floor(Number(params.get('page')) || 1)))
  const pageSize = 6
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize, totalPages: Math.ceil(items.length / pageSize), mapScope: 'current_page' }
}

export function loadPreviewSearch(params, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Cancelled', 'AbortError'))
    const cancel = () => { clearTimeout(timer); reject(new DOMException('Cancelled', 'AbortError')) }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel)
      if (params.get('previewState') === 'error') reject(new Error('We couldn’t load the listings. Please try again.'))
      else resolve({ results: searchPreview(params), filters: previewFilters() })
    }, params.get('previewState') === 'loading' ? 30000 : 180)
    signal?.addEventListener('abort', cancel, { once: true })
  })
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
