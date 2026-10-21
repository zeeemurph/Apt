// Synthetic provider responses for deterministic tests and the disposable browser demo.
// Never imported by the production server. No network calls or real credentials.
const { geocode } = require('../utils/geocoding');
const { verifyPostal } = require('../utils/postalVerification');
const { resolveListingLocation } = require('../utils/listingLocation');

const fixtureAddress = '100 Synthetic Street, Example City, PA 00000';
const testPolicy = { id: 'test-only', minConfidence: 0.99, minBuildingConfidence: 0.99 };

async function fixtureLocation(address, scenario = 'verified') {
  const candidate = {
    lat: 40.8, lon: -77.86, result_type: scenario === 'street' ? 'street' : 'building',
    address_line1: '100 Synthetic Street', postcode: '00000',
    housenumber: '100', street: 'Synthetic Street', city: 'Example City', state_code: 'PA', country_code: 'us',
    rank: { confidence: scenario === 'low_confidence' ? 0.5 : 1, confidence_building_level: 1, match_type: 'full_match' },
  };
  const postal = {
    deliverability: scenario === 'undeliverable' ? 'undeliverable'
      : scenario === 'missing_unit' ? 'deliverable_missing_unit' : 'deliverable',
    primary_line: scenario === 'postal_conflict' ? '200 Other Street' : '100 SYNTHETIC STREET',
    last_line: 'EXAMPLE CITY PA 00000', components: { zip_code: '00000' },
  };
  const response = (payload) => async () => ({ ok: true, json: async () => payload });
  const unavailable = async () => { throw new Error('Synthetic provider outage'); };
  return resolveListingLocation(address, {
    policy: scenario === 'policy_missing' ? null : testPolicy,
    geocodeAddress: (input) => geocode(input, {
      apiKey: scenario === 'not_configured' ? '' : 'fixture',
      fetchImpl: scenario === 'provider_error' ? unavailable : response({
        results: scenario === 'no_match' ? [] : scenario === 'ambiguous' ? [candidate, candidate] : [candidate],
      }),
    }),
    verifyAddress: (input) => verifyPostal(input, {
      apiKey: scenario === 'not_configured' ? '' : 'live_fixture',
      fetchImpl: scenario === 'postal_error' ? unavailable : response(postal),
    }),
  });
}

module.exports = { fixtureAddress, fixtureLocation };
