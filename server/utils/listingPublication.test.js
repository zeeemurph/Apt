const { test } = require('node:test');
const assert = require('node:assert/strict');
const { addressPublicationError } = require('./listingPublication');
const { fixtureAddress, fixtureLocation } = require('../test-support/locationFixtures');
const { resolveGeographicLocation } = require('./listingLocation');

test('geographic-only results can publish without claiming postal verification', async () => {
  const fixture = await fixtureLocation(fixtureAddress);
  const result = await resolveGeographicLocation(fixtureAddress, { geocodeAddress: async () => fixture.geocoding });
  assert.equal(addressPublicationError(result), null);
  assert.notEqual(result.verificationStatus, 'verified_existing');
  assert.equal(result.postal.status, 'not_checked');
  assert.equal(addressPublicationError({ ...result, mapStatus: 'unresolved' }).status, 422);
  assert.equal(addressPublicationError({ ...result, coordinates: null }).status, 422);
});

test('publication requires agreement of geographic and postal checks', async () => {
  assert.equal(addressPublicationError(await fixtureLocation(fixtureAddress)), null);
  for (const scenario of ['no_match', 'ambiguous', 'street', 'low_confidence', 'postal_conflict', 'missing_unit', 'undeliverable']) {
    const error = addressPublicationError(await fixtureLocation(fixtureAddress, scenario));
    assert.equal(error.status, 422, scenario);
    assert.equal(error.field, 'address');
    assert.match(error.message, /Address couldn't be verified/);
  }
});

test('missing configuration, policy and either provider outage block publication as unavailable', async () => {
  for (const scenario of ['not_configured', 'policy_missing', 'provider_error', 'postal_error']) {
    const error = addressPublicationError(await fixtureLocation(fixtureAddress, scenario));
    assert.equal(error.status, 503, scenario);
    assert.equal(error.code, 'address_verification_unavailable');
    assert.match(error.message, ['not_configured', 'policy_missing'].includes(scenario) ? /setup is incomplete/ : /try again later/);
    assert.ok(!error.message.includes(fixtureAddress));
  }
  assert.equal(addressPublicationError(null).status, 503);
});

test('incomplete addresses ask for the required format instead of reporting a provider outage', async () => {
  const location = await resolveGeographicLocation('123 Street Name Here', {
    geocodeAddress: () => assert.fail('The provider must not be called'),
  });
  const error = addressPublicationError(location);
  assert.equal(error.status, 422);
  assert.equal(error.code, 'address_not_verified');
  assert.equal(error.field, 'address');
  assert.match(error.message, /street number and street, city, state ZIP code/);
  assert.ok(!error.message.includes('unavailable'));
});
