// Provider translation only. Acceptance of a coordinate belongs in listingLocation.js.
function coordinate(value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error('Invalid coordinate');
  return value;
}

function confidence(value) {
  if (value == null) return null;
  return coordinate(value, 0, 1);
}

function parseGeocoding(payload) {
  if (!Array.isArray(payload?.results)) throw new Error('Invalid geocoding response');
  const candidates = payload.results.map((item) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid candidate');
    const rank = item.rank ?? {};
    if (typeof rank !== 'object' || Array.isArray(rank)) throw new Error('Invalid rank');
    return {
      latitude: coordinate(item.lat, -90, 90),
      longitude: coordinate(item.lon, -180, 180),
      formattedAddress: typeof item.formatted === 'string' ? item.formatted : null,
      addressLine1: typeof item.address_line1 === 'string' ? item.address_line1 : null,
      postcode: typeof item.postcode === 'string' ? item.postcode : null,
      houseNumber: typeof item.housenumber === 'string' ? item.housenumber : null,
      street: typeof item.street === 'string' ? item.street : null,
      city: typeof item.city === 'string' ? item.city : null,
      stateCode: typeof item.state_code === 'string' ? item.state_code : null,
      countryCode: typeof item.country_code === 'string' ? item.country_code : null,
      precision: typeof item.result_type === 'string' ? item.result_type : 'unknown',
      matchType: typeof rank.match_type === 'string' ? rank.match_type : null,
      confidence: confidence(rank.confidence),
      buildingConfidence: confidence(rank.confidence_building_level),
    };
  });
  return {
    status: candidates.length === 0 ? 'no_match' : candidates.length === 1 ? 'single_candidate' : 'multiple_candidates',
    candidates,
    error: null,
  };
}

async function geocode(address, { apiKey = process.env.GEOAPIFY_API_KEY, fetchImpl = fetch } = {}) {
  if (typeof address !== 'string' || !address.trim()) throw new TypeError('Address is required');
  if (!apiKey) return { status: 'not_configured', candidates: [], error: null };
  const url = new URL('https://api.geoapify.com/v1/geocode/search');
  url.search = new URLSearchParams({ text: address.trim(), filter: 'countrycode:us', format: 'json', limit: '5', apiKey });
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { status: 'provider_error', candidates: [], error: `http_${response.status}` };
    return parseGeocoding(await response.json());
  } catch {
    // Do not leak provider URLs (API keys), address text, or raw exception messages.
    return { status: 'provider_error', candidates: [], error: 'unavailable_or_invalid_response' };
  }
}

module.exports = { geocode, parseGeocoding };
