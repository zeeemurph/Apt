const { Apartment, UTILITIES, PROPERTY_TYPES } = require('../models/Apartment');

class SearchError extends Error {}
const categorical = {
  propertyType: PROPERTY_TYPES, listingType: ['entire', 'room'],
  furnished: ['yes', 'no', 'partially'], laundry: ['in-unit', 'in-building', 'none'],
  utilities: UTILITIES,
};
const sortOrders = { newest: { createdAt: -1, _id: -1 }, price_asc: { pricePerMonth: 1, _id: 1 }, price_desc: { pricePerMonth: -1, _id: 1 }, distance_asc: { sortDistance: 1, _id: 1 } };

function parseSearch(query) {
  const allowed = new Set(['q', ...Object.keys(categorical), 'parking', 'petsAllowed', 'minPrice', 'maxPrice', 'minBedrooms', 'minBathrooms', 'maxDistance', 'availableFrom', 'availableUntil', 'page', 'pageSize', 'sort', 'includeMap']);
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.has(key) || typeof value !== 'string' || value.length > 250) throw new SearchError(`Invalid search parameter: ${key}`);
  }
  const match = { status: 'available' };
  const q = query.q?.trim();
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    match.$or = ['address', 'propertyName', 'description', 'managementCompany'].map((field) => ({ [field]: regex }));
  }
  for (const [field, options] of Object.entries(categorical)) {
    if (query[field] !== undefined) {
      const values = [...new Set(query[field].split(','))];
      if (values.some((value) => !options.includes(value))) throw new SearchError(`Invalid ${field}`);
      match[field] = { [field === 'utilities' ? '$all' : '$in']: values };
    }
  }
  for (const field of ['parking', 'petsAllowed']) {
    if (query[field] !== undefined) {
      if (!['true', 'false'].includes(query[field])) throw new SearchError(`Invalid ${field}`);
      match[field] = query[field] === 'true';
    }
  }
  const number = (key, fallback, max = 1000000) => {
    if (query[key] === undefined) return fallback;
    if (!/^\d+(\.\d+)?$/.test(query[key])) throw new SearchError(`Invalid ${key}`);
    const value = Number(query[key]);
    if (!Number.isFinite(value) || value > max) throw new SearchError(`Invalid ${key}`);
    return value;
  };
  const min = number('minPrice', undefined), max = number('maxPrice', undefined);
  if (min !== undefined && max !== undefined && min > max) throw new SearchError('Minimum price exceeds maximum');
  if (min !== undefined || max !== undefined) match.pricePerMonth = { ...(min !== undefined && { $gte: min }), ...(max !== undefined && { $lte: max }) };
  for (const [param, field] of [['minBedrooms', 'bedrooms'], ['minBathrooms', 'bathrooms']]) {
    const value = number(param, undefined, 100);
    if (value !== undefined) match[field] = { $gte: value };
  }
  const maxDistance = number('maxDistance', undefined, 25000);
  if (maxDistance !== undefined) {
    match['location.mapStatus'] = 'resolved';
    match['location.distance.miles'] = { $type: 'number', $lte: maxDistance };
  }
  const dates = {};
  for (const key of ['availableFrom', 'availableUntil']) {
    if (query[key] !== undefined) {
      const date = new Date(query[key]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(query[key]) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== query[key]) throw new SearchError(`Invalid ${key}`);
      dates[key] = date;
    }
  }
  if (dates.availableFrom && dates.availableUntil && dates.availableFrom >= dates.availableUntil) throw new SearchError('End date must follow start date');
  // The listing must cover the entire requested stay, not just overlap it.
  if (dates.availableFrom) match.availableFrom = { $lte: dates.availableFrom };
  if (dates.availableUntil) match.availableUntil = { $gte: dates.availableUntil };
  const page = number('page', 1, 10000), pageSize = number('pageSize', 12, 48);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1) throw new SearchError('Invalid pagination');
  const sort = sortOrders[query.sort ?? 'newest'];
  if (!Object.hasOwn(sortOrders, query.sort ?? 'newest')) throw new SearchError('Invalid sort');
  if (query.includeMap !== undefined && query.includeMap !== 'true') throw new SearchError('Invalid includeMap');
  return { match, page, pageSize, sort, includeMap: query.includeMap === 'true' };
}

function searchProjection({ compact = false } = {}) {
  const photos = { $cond: [{ $isArray: '$photos' }, '$photos', []] };
  const hasName = { $and: [{ $eq: [{ $type: '$propertyName' }, 'string'] }, { $ne: ['$propertyName', ''] }] };
  return {
    _id: 1, propertyType: { $ifNull: ['$propertyType', null] },
    name: { $cond: [hasName, '$propertyName', '$address'] },
    listingType: 1, pricePerMonth: 1, bedrooms: 1, bathrooms: 1, parking: 1,
    ...(!compact && {
      address: 1, availableFrom: 1, availableUntil: 1, utilities: 1, petsAllowed: 1, furnished: 1, laundry: 1,
      verificationStatus: { $ifNull: ['$location.verificationStatus', 'unresolved'] },
    }),
    photos: { $map: { input: compact ? { $slice: [photos, 1] } : photos, as: 'photo', in: { url: '$$photo.url' } } },
    mapStatus: { $ifNull: ['$location.mapStatus', 'unresolved'] },
    coordinates: { $cond: [{ $eq: ['$location.mapStatus', 'resolved'] }, '$location.coordinates', null] },
    distance: { $cond: [{ $eq: ['$location.mapStatus', 'resolved'] }, '$location.distance', null] },
  };
}

async function searchProperties(query) {
  const { match, page, pageSize, sort, includeMap } = parseSearch(query);
  const sortStages = [
    ...(query.sort === 'distance_asc' ? [{ $set: { sortDistance: { $cond: [
      { $eq: ['$location.mapStatus', 'resolved'] }, { $ifNull: ['$location.distance.miles', Number.MAX_VALUE] }, Number.MAX_VALUE,
    ] } } }] : []),
    { $sort: sort },
  ];
  const [result] = await Apartment.aggregate([
    { $match: match },
    { $facet: {
      items: [
        ...sortStages, { $skip: (page - 1) * pageSize }, { $limit: pageSize }, { $project: searchProjection() },
      ],
      count: [{ $count: 'total' }],
      ...(includeMap && { map: [
        { $match: {
          'location.mapStatus': 'resolved',
          'location.coordinates.latitude': { $gte: -90, $lte: 90 },
          'location.coordinates.longitude': { $gte: -180, $lte: 180 },
        } },
        ...sortStages,
        { $project: searchProjection({ compact: true }) },
      ] }),
    } },
  ]);
  const total = result.count[0]?.total ?? 0;
  return {
    items: result.items, total, page, pageSize, totalPages: Math.ceil(total / pageSize),
    mapScope: includeMap ? 'all_results' : 'current_page',
    ...(includeMap && { map: { items: result.map, total } }),
  };
}

async function filterOptions() {
  // Options come from available records, independently of the current search.
  const facets = {};
  for (const field of [...Object.keys(categorical), 'parking', 'petsAllowed']) {
    facets[field] = [
      ...(field === 'utilities' ? [{ $unwind: '$utilities' }] : []),
      { $match: { [field]: { $in: categorical[field] ?? [true, false] } } },
      { $group: { _id: `$${field}`, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, value: '$_id', count: 1 } },
    ];
  }
  facets.ranges = [{ $group: {
    _id: null, minPrice: { $min: '$pricePerMonth' }, maxPrice: { $max: '$pricePerMonth' },
    minBedrooms: { $min: '$bedrooms' }, maxBedrooms: { $max: '$bedrooms' },
    minBathrooms: { $min: '$bathrooms' }, maxBathrooms: { $max: '$bathrooms' },
    availableFrom: { $min: '$availableFrom' }, availableUntil: { $max: '$availableUntil' },
  } }, { $project: { _id: 0 } }];
  facets.distance = [
    { $match: { 'location.mapStatus': 'resolved', 'location.distance.miles': { $type: 'number' } } },
    { $group: { _id: null, min: { $min: '$location.distance.miles' }, max: { $max: '$location.distance.miles' } } },
    { $project: { _id: 0, min: 1, max: 1 } },
  ];
  const [result] = await Apartment.aggregate([{ $match: { status: 'available' } }, { $facet: facets }]);
  return { ...result, ranges: result.ranges[0] ?? null, distance: result.distance[0] ? { ...result.distance[0], unit: 'miles', method: 'straight_line', reference: 'Old Main' } : null, scope: 'all_available' };
}

module.exports = { SearchError, parseSearch, searchProperties, filterOptions };
