const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseSearch, SearchError } = require('./propertySearch');

test('search parses supported filters and literal text, with stable pagination', () => {
  const result = parseSearch({ q: 'a.*', propertyType: 'house,apartment', parking: 'false', utilities: 'water,internet', minPrice: '0', maxPrice: '1500', pageSize: '24', sort: 'price_asc' });
  assert.equal(result.match.status, 'available');
  assert.deepEqual(result.match.utilities, { $all: ['water', 'internet'] });
  assert.equal(result.match.parking, false);
  assert.equal(result.match.$or[0].address.test('abc'), false);
  assert.equal(result.match.$or[0].address.test('a.*'), true);
  assert.deepEqual(result.sort, { pricePerMonth: 1, _id: 1 });
});

test('search rejects injection, repeated values, invalid ranges, dates and unbounded pages', () => {
  for (const query of [
    { q: ['one', 'two'] }, { q: { $ne: '' } }, { owner: 'someone' },
    { minPrice: '-1' }, { maxPrice: 'Infinity' }, { minPrice: '10', maxPrice: '9' },
    { parking: 'yes' }, { propertyType: 'castle' }, { utilities: '' }, { sort: '__proto__' },
    { page: '0' }, { page: '1.5' }, { pageSize: '49' },
    { availableFrom: '2026-02-30' }, { availableFrom: '2026-12-01', availableUntil: '2026-11-01' },
  ]) assert.throws(() => parseSearch(query), SearchError);
});

test('availability covers the requested stay and does not merely overlap', () => {
  const { match } = parseSearch({ availableFrom: '2026-11-01', availableUntil: '2026-12-01' });
  assert.equal(match.availableFrom.$lte.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.equal(match.availableUntil.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
});
