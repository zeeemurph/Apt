const { test } = require('node:test');
const assert = require('node:assert/strict');
const { geocode } = require('./geocoding');
const { verifyPostal } = require('./postalVerification');
const { assessLocation, configuredPolicy, resolveListingLocation, resolveGeographicLocation } = require('./listingLocation');
const { campusDistance } = require('./campusDistance');

const address = '100 Synthetic Street, Example City, PA 00000';
const candidate = { lat: 40.8, lon: -77.86, result_type: 'building', address_line1: '100 Synthetic Street', housenumber: '100', street: 'Synthetic Street', city: 'Example City', state_code: 'PA', country_code: 'us', postcode: '00000', rank: { confidence: 1, confidence_building_level: 1, match_type: 'full_match' } };
const postalPayload = { deliverability: 'deliverable', primary_line: '100 SYNTHETIC STREET', secondary_line: '', last_line: 'EXAMPLE CITY PA 00000', components: { zip_code: '00000' } };
const response = (payload, status = 200) => async () => ({ ok: status === 200, status, json: async () => payload });
// Illustrative TEST policy only. No production acceptance threshold is selected.
const policy = { id: 'test-only', minConfidence: 0.99, minBuildingConfidence: 0.99 };
const geo = (payload = { results: [candidate] }) => geocode(address, { apiKey: 'fixture-key', fetchImpl: response(payload) });
const postal = (payload = postalPayload) => verifyPostal(address, { apiKey: 'live_fixture', fetchImpl: response(payload) });

test('geocoding preserves precision, ambiguity, no match and confidence', async () => {
  assert.equal((await geo()).candidates[0].buildingConfidence, 1);
  assert.equal((await geo({ results: [{ ...candidate, result_type: 'street' }] })).candidates[0].precision, 'street');
  assert.equal((await geo({ results: [candidate, candidate] })).status, 'multiple_candidates');
  assert.equal((await geo({ results: [] })).status, 'no_match');
});

test('geocoding handles invalid responses, coordinates, rate limit, timeout without leaking input', async () => {
  for (const payload of [{}, { results: [null] }, { results: [{ ...candidate, lat: '40' }] }, { results: [{ ...candidate, lon: 181 }] }, { results: [{ ...candidate, rank: { confidence: 2 } }] }]) {
    assert.equal((await geo(payload)).status, 'provider_error');
  }
  assert.equal((await geocode(address, { apiKey: 'secret', fetchImpl: response({}, 429) })).error, 'http_429');
  const result = await geocode(address, { apiKey: 'secret', fetchImpl: async () => { throw new Error(`secret ${address}`); } });
  assert.equal(result.status, 'provider_error');
  assert.ok(!JSON.stringify(result).includes(address));
  assert.ok(!JSON.stringify(result).includes('secret'));
});

test('provider requests send the intended address and constrain geocoding to US', async () => {
  await geocode(address, { apiKey: 'fixture-key', fetchImpl: async (url, options) => {
    assert.equal(url.searchParams.get('text'), address);
    assert.equal(url.searchParams.get('filter'), 'countrycode:us');
    assert.equal(url.searchParams.get('limit'), '5');
    assert.ok(options.signal);
    return { ok: true, json: async () => ({ results: [] }) };
  } });
  await verifyPostal(address, { apiKey: 'live_fixture', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.lob.com/v1/us_verifications');
    assert.deepEqual(JSON.parse(options.body), { address });
    assert.equal(options.method, 'POST');
    assert.ok(options.signal);
    return { ok: true, json: async () => postalPayload };
  } });
});

test('missing configuration never calls a provider; Lob test keys cannot verify', async () => {
  const neverFetch = async () => assert.fail('Network should not be called');
  assert.equal((await geocode(address, { apiKey: '', fetchImpl: neverFetch })).status, 'not_configured');
  assert.equal((await verifyPostal(address, { apiKey: '', fetchImpl: neverFetch })).status, 'not_configured');
  assert.equal((await verifyPostal(address, { apiKey: 'test_fixture', fetchImpl: neverFetch })).error, 'live_key_required');
  await assert.rejects(() => geocode(' '), TypeError);
  await assert.rejects(() => verifyPostal(null), TypeError);
});

test('postal verification distinguishes delivery, unit corrections, rejection, provider errors', async () => {
  assert.equal((await postal()).status, 'deliverable');
  for (const deliverability of ['deliverable_missing_unit', 'deliverable_incorrect_unit', 'deliverable_unnecessary_unit']) {
    assert.equal((await postal({ ...postalPayload, deliverability })).status, 'needs_review');
  }
  assert.equal((await postal({ deliverability: 'undeliverable' })).status, 'undeliverable');
  for (const payload of [{}, { deliverability: 'deliverable' }]) assert.equal((await postal(payload)).status, 'provider_error');
  assert.equal((await verifyPostal(address, { apiKey: 'live_fixture', fetchImpl: response({}, 429) })).error, 'http_429');
  assert.equal((await verifyPostal(address, { apiKey: 'live_fixture', fetchImpl: async () => { throw new Error('secret'); } })).status, 'provider_error');
});

test('location policy requires building precision, explicit thresholds and unambiguous results', async () => {
  const g = await geo();
  const p = await postal();
  assert.equal(assessLocation(g, p).reason, 'acceptance_policy_required');
  assert.equal(assessLocation(g, p, policy).verificationStatus, 'verified_existing');
  for (const precision of ['street', 'city', 'amenity']) {
    const result = assessLocation(await geo({ results: [{ ...candidate, result_type: precision }] }), p, policy);
    assert.equal(result.coordinates, null);
    assert.equal(result.distance, null);
  }
  for (const results of [[], [candidate, candidate], [{ ...candidate, rank: { confidence: 0.5, confidence_building_level: 1 } }]]) {
    assert.equal(assessLocation(await geo({ results }), p, policy).mapStatus, 'unresolved');
  }
  assert.equal(configuredPolicy({}), null);
  assert.equal(configuredPolicy({ GEO_POLICY_ID: 'bad', GEO_MIN_CONFIDENCE: 'oops', GEO_MIN_BUILDING_CONFIDENCE: '1' }), null);
});

test('postal conflicts never become verified pins; a postal outage cannot verify existence', async () => {
  const g = await geo();
  for (const p of [await postal({ ...postalPayload, primary_line: '200 OTHER STREET' }), await postal({ deliverability: 'undeliverable' }), await postal({ ...postalPayload, deliverability: 'deliverable_missing_unit' })]) {
    assert.equal(assessLocation(g, p, policy).verificationStatus, 'needs_review');
    assert.equal(assessLocation(g, p, policy).coordinates, null);
  }
  const result = assessLocation(g, { status: 'provider_error' }, policy);
  assert.equal(result.mapStatus, 'resolved');
  assert.equal(result.verificationStatus, 'unresolved');
});

test('distance is in miles, handles zero/invalid points, and uses the stated reference', () => {
  assert.equal(campusDistance({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 }).miles, 0);
  assert.ok(Math.abs(campusDistance({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }).miles - 69.0934) < 0.001);
  assert.equal(campusDistance(null), null);
  assert.equal(campusDistance({ latitude: 91, longitude: 0 }), null);
  const result = campusDistance({ latitude: 40.8, longitude: -77.86 });
  assert.equal(result.method, 'straight_line');
  assert.equal(result.reference.name, 'Old Main');
});

test('location orchestrator composes both providers and records the applied policy', async () => {
  const result = await resolveListingLocation(address, { geocodeAddress: () => geo(), verifyAddress: () => postal(), policy });
  assert.equal(result.policyId, 'test-only');
  assert.equal(result.verificationStatus, 'verified_existing');
  assert.ok(result.checkedAt instanceof Date);
});

test('geographic-only posting accepts a building match without invoking postal verification', async () => {
  let calls = 0;
  const result = await resolveGeographicLocation(address, {
    geocodeAddress: () => { calls++; return geo(); },
    verifyAddress: () => assert.fail('Postal verification must not run'),
  });
  assert.equal(calls, 1);
  assert.equal(result.verificationStatus, 'geographic_match');
  assert.equal(result.mapStatus, 'resolved');
  assert.equal(result.policyId, 'geographic-building-amenity-v3');
  assert.deepEqual(result.postal, { status: 'not_checked' });
});

test('incomplete posting addresses are unresolved without calling the geographic provider', async () => {
  for (const input of ['123 Street Name Here', '100 Synthetic Street, Example City, PA',
    '100 Synthetic Street, PA 00000', 'Example City, PA 00000', '']) {
    const result = await resolveGeographicLocation(input, {
      geocodeAddress: () => assert.fail('Incomplete addresses must not call the provider'),
    });
    assert.equal(result.reason, 'address_components_required');
    assert.deepEqual(result.geocoding, { status: 'not_requested', candidates: [], error: null });
    assert.equal(result.mapStatus, 'unresolved');
    assert.equal(result.verificationStatus, 'unresolved');
    assert.equal(result.coordinates, null);
    assert.equal(result.selectedCandidateIndex, null);
    assert.deepEqual(result.postal, { status: 'not_checked' });
  }
});

test('geographic-only posting rejects no match, ambiguity, coarse, partial and weak matches', async () => {
  for (const results of [[], [candidate, { ...candidate, lon: -77.87 }],
    ...['street', 'city'].map((result_type) => [{ ...candidate, result_type }]),
    ...[{ confidence: 0.5, confidence_building_level: 0, match_type: 'full_match' },
      { confidence: 0, confidence_building_level: 1, match_type: 'full_match' },
      { confidence: 1, confidence_building_level: 1, match_type: 'match_by_street' },
      { confidence: 1 }].map((rank) => [{ ...candidate, rank }]),
  ]) {
    const result = await resolveGeographicLocation(address, { geocodeAddress: () => geo({ results }) });
    assert.equal(result.mapStatus, 'unresolved', JSON.stringify(results));
    assert.equal(result.verificationStatus, 'unresolved');
    assert.equal(result.coordinates, null);
  }
  for (const status of ['provider_error', 'not_configured']) {
    const result = await resolveGeographicLocation(address, { geocodeAddress: async () => ({ status, candidates: [] }) });
    assert.equal(result.verificationStatus, 'unresolved');
    assert.equal(result.geocoding.status, status);
  }
});
