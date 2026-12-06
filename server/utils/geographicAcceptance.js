const { validPoint, campusDistance, distanceInMiles } = require('./campusDistance');

// Product policy, separate from Geoapify response parsing.
const geographicPostingPolicy = Object.freeze({
  id: 'geographic-building-amenity-v3',
  allowInnerPart: true,
  allowStateCollegeLocalityVariants: true,
  duplicateAmenityRadiusMeters: 10,
});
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

function matchesRequestedAddress(candidate, requested, { allowStateCollegeLocalityVariants = false } = {}) {
  return requested && candidate.houseNumber && candidate.street
    && words(candidate.countryCode) === 'US'
    && streetWords(`${candidate.houseNumber} ${candidate.street}`) === requested.primary
    && words(candidate.stateCode) === requested.state
    && (matchesLocality(candidate, requested)
      || (allowStateCollegeLocalityVariants && matchesStateCollegeLocality(candidate, requested)));
}

function matchesLocality(candidate, requested) {
  return words(candidate.city) === requested.city
    && String(candidate.postcode ?? '').slice(0, 5) === requested.zip;
}

function matchesStateCollegeLocality(candidate, requested) {
  if (requested.state !== 'PA') return false;
  const city = words(candidate.city);
  const zip = String(candidate.postcode ?? '').slice(0, 5);
  // Geoapify uses State College for some University Park mailing addresses.
  if (requested.zip === '16802' && zip === '16802') {
    return [city, requested.city].every((name) => ['STATE COLLEGE', 'UNIVERSITY PARK'].includes(name));
  }
  // Local geographic and published ZIPs can differ where the two areas meet.
  return requested.city === 'STATE COLLEGE' && city === requested.city
    && [zip, requested.zip].every((code) => ['16801', '16802'].includes(code));
}

function assessGeographicLocation(address, geocoding, policy = geographicPostingPolicy) {
  const unresolved = { mapStatus: 'unresolved', reason: geocoding.status, verificationStatus: 'unresolved', coordinates: null, distance: null, selectedCandidateIndex: null };
  const requested = requestedComponents(address);
  if (!requested) return { ...unresolved, reason: 'address_components_required' };
  if (!['single_candidate', 'multiple_candidates'].includes(geocoding.status)) return unresolved;
  if (!policy) return { ...unresolved, reason: 'acceptance_policy_required' };
  const precise = geocoding.candidates.map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate: c }) => ['building', 'amenity'].includes(c.precision) && validPoint(c));
  const strong = precise.filter(({ candidate: c }) => (c.matchType === 'full_match'
    || (policy.allowInnerPart && c.matchType === 'inner_part'))
    // A zero building score can accompany an interpolated street result labeled as a building.
    && c.confidence > 0 && c.buildingConfidence > 0
    && c.confidence >= (policy.minConfidence ?? 0)
    && c.buildingConfidence >= (policy.minBuildingConfidence ?? 0));
  const matches = strong.filter(({ candidate }) => matchesRequestedAddress(candidate, requested, policy));
  if (!matches.length) return { ...unresolved, reason: !precise.length ? 'insufficient_precision' : !strong.length ? 'match_requires_review' : 'address_component_mismatch' };
  const exactLocality = matches.filter(({ candidate }) => matchesLocality(candidate, requested));
  const localityMatches = exactLocality.length ? exactLocality : matches;
  const fullMatches = localityMatches.filter(({ candidate }) => candidate.matchType === 'full_match');
  const preferred = fullMatches.length ? fullMatches : localityMatches;
  const points = new Set(preferred.map(({ candidate: c }) => `${c.latitude},${c.longitude}`));
  // Nearby named-place pins may be duplicates only when each matches the full
  // civic address. Compare every pair to prevent a chain of pins bridging two sites.
  const duplicateAmenities = points.size > 1 && policy.duplicateAmenityRadiusMeters > 0
    && exactLocality.length > 0 && preferred.every(({ candidate: c }) => c.precision === 'amenity')
    && preferred.every(({ candidate: a }, index) => preferred.slice(index + 1)
      .every(({ candidate: b }) => distanceInMiles(a, b) * 1609.344 <= policy.duplicateAmenityRadiusMeters));
  if (points.size !== 1 && !duplicateAmenities) return { ...unresolved, reason: 'multiple_matching_locations' };
  const chosen = preferred.find(({ candidate: c }) => c.precision === 'building') || preferred[0];
  const coordinates = { latitude: chosen.candidate.latitude, longitude: chosen.candidate.longitude };
  return { mapStatus: 'resolved', reason: null, verificationStatus: 'geographic_match', coordinates, distance: campusDistance(coordinates), selectedCandidateIndex: chosen.index };
}

module.exports = { geographicPostingPolicy, requestedComponents, matchesRequestedAddress, assessGeographicLocation };
