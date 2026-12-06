const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assessGeographicLocation, requestedComponents } = require('./geographicAcceptance');

const address = '100 E Synthetic Ave, Example City, PA 00000';
const candidate = { latitude: 40.8, longitude: -77.86, precision: 'building', matchType: 'full_match', confidence: 1, buildingConfidence: 1, houseNumber: '100', street: 'East Synthetic Avenue', city: 'Example City', stateCode: 'PA', countryCode: 'us', postcode: '00000' };
const assess = (candidates, input = address) => assessGeographicLocation(input, { status: candidates.length === 1 ? 'single_candidate' : candidates.length ? 'multiple_candidates' : 'no_match', candidates });

test('building and amenity matches require complete agreeing address components', () => {
  for (const precision of ['building', 'amenity']) {
    const result = assess([{ ...candidate, precision }]);
    assert.equal(result.verificationStatus, 'geographic_match');
    assert.equal(result.selectedCandidateIndex, 0);
  }
  const named = assess([{ ...candidate, precision: 'amenity' }], 'Synthetic Apartments 100 East Synthetic Avenue, Example City, Pennsylvania 00000');
  assert.equal(named.mapStatus, 'resolved');
  assert.equal(assess([candidate], `${address.replace(', Example', ' Apt 4, Example')}`).mapStatus, 'resolved');
  assert.equal(requestedComponents('Example City, PA 00000'), null);
});

test('extra weaker or nonmatching candidates do not obscure one exact address match', () => {
  for (const other of [{ ...candidate, precision: 'amenity', matchType: 'inner_part', longitude: -77.87 },
    { ...candidate, houseNumber: '200', longitude: -77.87 }]) {
    const result = assess([other, candidate]);
    assert.equal(result.mapStatus, 'resolved');
    assert.equal(result.selectedCandidateIndex, 1);
    assert.equal(result.coordinates.longitude, candidate.longitude);
  }
});

test('coincident matching building/place records are accepted; distinct matching locations remain ambiguous', () => {
  const duplicate = assess([{ ...candidate, precision: 'amenity' }, candidate]);
  assert.equal(duplicate.selectedCandidateIndex, 1);
  const ambiguous = assess([candidate, { ...candidate, precision: 'amenity', longitude: -77.87 }]);
  assert.equal(ambiguous.reason, 'multiple_matching_locations');
  assert.equal(ambiguous.coordinates, null);
});

test('an amenity inner-part result can match an exact street address without perfect scores', () => {
  const result = assess([{ ...candidate, precision: 'amenity', matchType: 'inner_part',
    confidence: 0.9, buildingConfidence: 0.9 }]);
  assert.equal(result.verificationStatus, 'geographic_match');
  assert.equal(result.selectedCandidateIndex, 0);
});

test('nearby points are treated as duplicate amenities only for an exact shared civic address', () => {
  const amenity = { ...candidate, precision: 'amenity', matchType: 'inner_part' };
  const nearby = { ...amenity, latitude: amenity.latitude + 0.00007 };
  assert.equal(assess([amenity, nearby]).selectedCandidateIndex, 0);
  const farther = { ...amenity, latitude: amenity.latitude + 0.00014 };
  assert.equal(assess([amenity, nearby, farther]).reason, 'multiple_matching_locations');
  assert.equal(assess([candidate, { ...candidate, latitude: nearby.latitude }]).reason, 'multiple_matching_locations');
  const withDifferentZip = [amenity, nearby].map((entry) => ({ ...entry, city: 'State College', postcode: '16802' }));
  assert.equal(assess(withDifferentZip, '100 E Synthetic Ave, State College, PA 16801').reason, 'multiple_matching_locations');
});

test('local city and ZIP variants resolve only with the same street address', () => {
  const localAddress = '100 E Synthetic Ave, University Park, PA 16802';
  const local = { ...candidate, city: 'State College', postcode: '16802', confidence: 0.69, buildingConfidence: 0.69 };
  assert.equal(assess([local], localAddress).mapStatus, 'resolved');
  assert.equal(assess([{ ...local, houseNumber: '101' }], localAddress).mapStatus, 'unresolved');
  assert.equal(assess([{ ...local, postcode: '16801' }], localAddress).mapStatus, 'unresolved');

  const stateCollegeAddress = '100 E Synthetic Ave, State College, PA 16801';
  assert.equal(assess([local], stateCollegeAddress).mapStatus, 'resolved');
  const exact = { ...local, postcode: '16801', longitude: -77.87 };
  assert.equal(assess([local, exact], stateCollegeAddress).selectedCandidateIndex, 1);
  assert.equal(assess([{ ...local, postcode: null }], stateCollegeAddress).mapStatus, 'unresolved');
  assert.equal(assess([{ ...local, postcode: '16803' }], stateCollegeAddress).mapStatus, 'unresolved');
});

test('perfect API scores cannot override wrong or missing address components', () => {
  for (const patch of [{ houseNumber: '999999' }, { street: 'Invented Road' }, { city: 'Other City' }, { stateCode: 'OH' }, { postcode: '99999' }, { countryCode: 'ca' }, { houseNumber: null }, { street: null }, { city: null }, { stateCode: null }, { postcode: null }]) {
    assert.equal(assess([{ ...candidate, ...patch }]).reason, 'address_component_mismatch', JSON.stringify(patch));
  }
});

test('amenity acceptance requires building evidence and valid coordinates', () => {
  for (const patch of [{ precision: 'street' }, { matchType: 'match_by_street' }, { confidence: 0 }, { buildingConfidence: 0 }, { buildingConfidence: null }, { longitude: NaN }]) {
    assert.equal(assess([{ ...candidate, precision: 'amenity', ...patch }]).mapStatus, 'unresolved', JSON.stringify(patch));
  }
  assert.equal(assess([]).mapStatus, 'unresolved');
});
