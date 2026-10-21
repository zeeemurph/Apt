const { validPoint, campusDistance } = require('./campusDistance');

// Product policy, separate from Geoapify response parsing. No proximity threshold
// is used to turn two different places into one building.
const geographicPostingPolicy = Object.freeze({ id: 'geographic-building-amenity-v2', minConfidence: 1, minBuildingConfidence: 1 });
const aliases = { EAST: 'E', WEST: 'W', NORTH: 'N', SOUTH: 'S', NORTHEAST: 'NE', NORTHWEST: 'NW', SOUTHEAST: 'SE', SOUTHWEST: 'SW', STREET: 'ST', AVENUE: 'AVE', ROAD: 'RD', DRIVE: 'DR', BOULEVARD: 'BLVD', LANE: 'LN', COURT: 'CT', PLACE: 'PL', TERRACE: 'TER', HIGHWAY: 'HWY', CIRCLE: 'CIR', PARKWAY: 'PKWY' };
function words(value) {
  return String(value ?? '').toUpperCase().replace(/[^A-Z0-9 -]/g, ' ').trim().replace(/\s+/g, ' ');
}
function streetWords(value) { return words(value).split(' ').map(word => aliases[word] || word).join(' '); }

function requestedComponents(address) {
  // Supported form: [optional place name] number street [unit], city, ST ZIP.
  // Units are retained in the listing but cannot be verified by this check.
  const [line, ...rest] = String(address).split(',');
  const number = line.match(/\b\d+[A-Za-z]?(?:-\d+[A-Za-z]?)?\b/);
  const locality = words(rest.join(' ')).match(/^(.+?) (PENNSYLVANIA|[A-Z]{2}) (\d{5})(?:-\d{4})?$/);
  if (!number || !locality) return null;
  const primary = line.slice(number.index).replace(/\s+(?:APT\.?|APARTMENT|UNIT|SUITE|STE\.?|#)\s*[A-Za-z0-9-]+\s*$/i, '');
  return { primary: streetWords(primary), city: words(locality[1]), state: locality[2] === 'PENNSYLVANIA' ? 'PA' : locality[2], zip: locality[3] };
}

function matchesRequestedAddress(candidate, requested) {
  return requested && candidate.houseNumber && candidate.street
    && words(candidate.countryCode) === 'US'
    && streetWords(`${candidate.houseNumber} ${candidate.street}`) === requested.primary
    && words(candidate.city) === requested.city
    && words(candidate.stateCode) === requested.state
    && String(candidate.postcode ?? '').slice(0, 5) === requested.zip;
}

function assessGeographicLocation(address, geocoding, policy = geographicPostingPolicy) {
  const unresolved = { mapStatus: 'unresolved', reason: geocoding.status, verificationStatus: 'unresolved', coordinates: null, distance: null, selectedCandidateIndex: null };
  if (!['single_candidate', 'multiple_candidates'].includes(geocoding.status)) return unresolved;
  if (!policy) return { ...unresolved, reason: 'acceptance_policy_required' };
  const requested = requestedComponents(address);
  if (!requested) return { ...unresolved, reason: 'address_components_required' };
  const precise = geocoding.candidates.map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate: c }) => ['building', 'amenity'].includes(c.precision) && validPoint(c));
  const strong = precise.filter(({ candidate: c }) => c.matchType === 'full_match'
    && c.confidence != null && c.buildingConfidence != null
    && c.confidence >= policy.minConfidence && c.buildingConfidence >= policy.minBuildingConfidence);
  const matches = strong.filter(({ candidate }) => matchesRequestedAddress(candidate, requested));
  if (!matches.length) return { ...unresolved, reason: !precise.length ? 'insufficient_precision' : !strong.length ? 'match_requires_review' : 'address_component_mismatch' };
  // Exactly coincident records with the same requested address can represent a
  // building and its named place. Different coordinates remain unresolved.
  const points = new Set(matches.map(({ candidate: c }) => `${c.latitude},${c.longitude}`));
  if (points.size !== 1) return { ...unresolved, reason: 'multiple_matching_locations' };
  const chosen = matches.find(({ candidate: c }) => c.precision === 'building') || matches[0];
  const coordinates = { latitude: chosen.candidate.latitude, longitude: chosen.candidate.longitude };
  return { mapStatus: 'resolved', reason: null, verificationStatus: 'geographic_match', coordinates, distance: campusDistance(coordinates), selectedCandidateIndex: chosen.index };
}

module.exports = { geographicPostingPolicy, requestedComponents, matchesRequestedAddress, assessGeographicLocation };
