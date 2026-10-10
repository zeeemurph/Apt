const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Apartment } = require('../models/Apartment');
const { userModels } = require('../models/User');
const { createPropertiesRouter } = require('./properties');
const { geocode } = require('../utils/geocoding');
const { verifyPostal } = require('../utils/postalVerification');
const { resolveListingLocation } = require('../utils/listingLocation');

let database, server, baseUrl, owner, token, viewerToken;
let geoCalls = 0;
let delayAddress = null, releaseDelayed, enteredDelayed;
const fixtureAddress = '100 Synthetic Street, Example City, PA 00000';
const baseListing = {
  address: fixtureAddress, bedrooms: 2, bathrooms: 1, pricePerMonth: 1000,
  leaseOwner: 'Synthetic Test Owner', availableFrom: '2026-11-01', availableUntil: '2027-05-01',
  listingType: 'entire', status: 'available', parking: false, petsAllowed: false,
};
const response = (payload) => async () => ({ ok: true, json: async () => payload });
const policy = { id: 'test-only', minConfidence: 0.99, minBuildingConfidence: 0.99 };

async function resolveLocation(address) {
  if (address === delayAddress) {
    enteredDelayed();
    await new Promise((resolve) => { releaseDelayed = resolve; });
  }
  geoCalls++;
  const failed = address.startsWith('No match');
  const providerError = address.startsWith('Provider error');
  return resolveListingLocation(address, {
    policy,
    geocodeAddress: (input) => geocode(input, { apiKey: 'fixture', fetchImpl: providerError ? async () => { throw new Error('synthetic provider outage'); } : response({ results: failed ? [] : [{
      lat: 40.8, lon: -77.86, result_type: 'building', address_line1: '100 Synthetic Street', postcode: '00000',
      rank: { confidence: 1, confidence_building_level: 1, match_type: 'full_match' },
    }] }) }),
    verifyAddress: (input) => verifyPostal(input, { apiKey: 'live_fixture', fetchImpl: response({
      deliverability: failed ? 'undeliverable' : 'deliverable', primary_line: '100 SYNTHETIC STREET',
      last_line: 'EXAMPLE CITY PA 00000', components: { zip_code: '00000' },
    }) }),
  });
}

before(async () => {
  // No .env is loaded. A fresh local mongod is the only database this suite uses.
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, '../node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  process.env.JWT_SECRET = 'synthetic-test-secret';
  const app = express();
  app.use(express.json());
  app.use('/api/properties', createPropertiesRouter({ resolveLocation }));
  app.use((error, req, res, next) => res.status(500).json({ error: 'Test server error', name: error.name }));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/properties`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
});

beforeEach(async () => {
  await Apartment.deleteMany({});
  await userModels.subleaser.deleteMany({});
  owner = await userModels.subleaser.create({ Name: 'Synthetic Test Owner', userName: 'fixture', password: 'not-a-real-password' });
  token = jwt.sign({ id: String(owner._id), role: 'subleaser' }, process.env.JWT_SECRET);
  viewerToken = jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'sublessee' }, process.env.JWT_SECRET);
  geoCalls = 0;
  delayAddress = null;
});

async function request(suffix = '', { auth = token, data, method = 'GET', recheckLocation } = {}) {
  const headers = auth ? { Authorization: `Bearer ${auth}` } : {};
  let body;
  if (data) {
    body = new FormData();
    body.set('data', JSON.stringify(data));
    body.set('keepPhotos', '[]');
    if (recheckLocation !== undefined) body.set('recheckLocation', recheckLocation);
  }
  const result = await fetch(`${baseUrl}${suffix}`, { method, headers, body });
  return { status: result.status, body: await result.json() };
}

async function seed(overrides = {}) {
  return Apartment.create({ ...baseListing, owner: owner._id, ...overrides });
}

test('listing creation persists provider results; search exposes only card and map fields', async () => {
  const created = await request('', { method: 'POST', data: { ...baseListing, propertyName: 'Synthetic House', propertyType: 'house' } });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.location, undefined);
  const saved = await Apartment.findById(created.body._id).select('+location');
  assert.equal(saved.location.verificationStatus, 'verified_existing');
  assert.equal(saved.location.geocoding.candidates[0].precision, 'building');
  assert.ok(saved.location.distance.miles > 0);
  const search = await request('/search');
  assert.equal(search.status, 200);
  assert.equal(search.body.total, 1);
  assert.equal(search.body.items[0]._id, created.body._id);
  assert.equal(search.body.items[0].name, 'Synthetic House');
  assert.deepEqual(search.body.items[0].coordinates, { latitude: 40.8, longitude: -77.86 });
  for (const field of ['location', 'owner', 'leaseOwner']) assert.equal(search.body.items[0][field], undefined);
  assert.equal((await request(`/${created.body._id}`)).body.location, undefined);
  assert.ok((await userModels.subleaser.findById(owner._id)).properties.some((id) => String(id) === created.body._id));
});

test('legacy records retain cards but their unstructured coordinates are never pins', async () => {
  await Apartment.collection.insertOne({ ...baseListing, owner: owner._id, coordinates: [-77, 40], distanceFromCampus: 5 });
  const { body } = await request('/search');
  assert.equal(body.items[0].name, fixtureAddress);
  assert.equal(body.items[0].propertyType, null);
  assert.equal(body.items[0].coordinates, null);
  assert.equal(body.items[0].distance, null);
  assert.equal(body.items[0].mapStatus, 'unresolved');
  assert.ok(Array.isArray((await request()).body));
});

test('combined filters, literal query, dates, stable pagination and empty states use MongoDB', async () => {
  await seed({ propertyName: 'A.*', propertyType: 'house', parking: true, utilities: ['water', 'internet'] });
  await seed({ propertyName: 'Alpha', propertyType: 'apartment', pricePerMonth: 1500 });
  await seed({ status: 'taken', pricePerMonth: 500 });
  const search = await request('/search?propertyType=house&parking=true&utilities=water,internet&maxPrice=1200&availableFrom=2026-12-01&availableUntil=2027-04-01');
  assert.equal(search.body.total, 1);
  assert.equal((await request('/search?q=A.*')).body.total, 1);
  const page1 = (await request('/search?sort=price_asc&pageSize=1')).body;
  const page2 = (await request('/search?sort=price_asc&pageSize=1&page=2')).body;
  assert.equal(page1.totalPages, 2);
  assert.notEqual(page1.items[0]._id, page2.items[0]._id);
  assert.equal(page2.items[0].pricePerMonth, 1500);
  assert.equal((await request('/search?page=3&pageSize=1')).body.items.length, 0);
  assert.equal((await request('/search?minPrice=9999')).body.total, 0);
  assert.equal((await request('/search?availableFrom=2026-10-01')).body.total, 0);
});

test('filter metadata reflects available database records and updates without frontend enums', async () => {
  assert.equal((await request('/filters')).body.ranges, null);
  await seed({ propertyType: 'house', utilities: ['water'], parking: true });
  const second = await seed({ propertyType: 'apartment', pricePerMonth: 1500, utilities: ['internet'] });
  await seed({ propertyType: 'condo', status: 'taken', pricePerMonth: 9999 });
  const first = (await request('/filters')).body;
  assert.deepEqual(first.propertyType.map((item) => item.value), ['apartment', 'house']);
  assert.equal(first.ranges.maxPrice, 1500);
  await Apartment.updateOne({ _id: second._id }, { $set: { status: 'taken' } });
  assert.deepEqual((await request('/filters')).body.propertyType, [{ count: 1, value: 'house' }]);
});

test('unauthenticated, unauthorized and invalid requests fail before providers run', async () => {
  assert.equal((await request('/search', { auth: null })).status, 401);
  assert.equal((await request('/filters', { auth: null })).status, 401);
  assert.equal((await request('', { method: 'POST', auth: viewerToken, data: baseListing })).status, 403);
  assert.equal((await request('', { method: 'POST', data: { ...baseListing, propertyType: 'castle' } })).status, 400);
  assert.equal((await request('', { method: 'POST', data: { ...baseListing, address: {} } })).status, 400);
  for (const suffix of ['/search?pageSize=1000', '/search?parking=maybe', '/search?q=x&q=y', '/search?sort=bad', '/search?owner=x', '/filters?q=x']) {
    assert.equal((await request(suffix)).status, 400, suffix);
  }
  assert.equal(geoCalls, 0);
});

test('edits preserve metadata, ignore client-supplied verification and clear stale pins', async () => {
  const created = (await request('', { method: 'POST', data: { ...baseListing, propertyName: 'Original', propertyType: 'house', location: { verificationStatus: 'forged' } } })).body;
  const updated = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, pricePerMonth: 1100 } });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.propertyName, 'Original');
  assert.equal(updated.body.propertyType, 'house');
  assert.equal(updated.body.location, undefined);
  assert.equal(geoCalls, 1);
  const changed = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: 'No match synthetic address' } });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.equal(geoCalls, 2);
  const item = (await request('/search')).body.items[0];
  assert.equal(item.coordinates, null);
  assert.equal(item.distance, null);
  assert.equal(item.verificationStatus, 'unresolved');
});

test('a delayed address lookup cannot overwrite a newer edit', async () => {
  const created = await seed();
  delayAddress = 'Delayed synthetic address';
  const entered = new Promise((resolve) => { enteredDelayed = resolve; });
  const slow = request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: delayAddress } });
  await entered;
  const fast = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: 'No match newer address' } });
  releaseDelayed();
  const stale = await slow;
  assert.equal(fast.status, 200);
  assert.equal(stale.status, 409);
  const saved = await Apartment.findById(created._id).select('+location');
  assert.equal(saved.address, 'No match newer address');
  assert.equal(saved.location.coordinates, null);
});

test('distance sorting puts unknowns last and distance filters exclude unknowns', async () => {
  await seed({ propertyName: 'Unknown distance' });
  await request('', { method: 'POST', data: { ...baseListing, propertyName: 'Known distance' } });
  const sorted = (await request('/search?sort=distance_asc')).body;
  assert.equal(sorted.items[0].name, 'Known distance');
  assert.equal(sorted.items[1].distance, null);
  assert.equal((await request('/search?maxDistance=1')).body.total, 1);
  assert.equal((await request('/search?maxDistance=0')).body.total, 0);
  const filters = (await request('/filters')).body;
  assert.ok(filters.distance.min > 0);
  assert.equal(filters.distance.unit, 'miles');
});

test('provider outages keep listings searchable without false pins or verification', async () => {
  const result = await request('', { method: 'POST', data: { ...baseListing, address: 'Provider error synthetic address' } });
  assert.equal(result.status, 201);
  const saved = await Apartment.findById(result.body._id).select('+location');
  assert.equal(saved.location.geocoding.status, 'provider_error');
  const item = (await request('/search')).body.items[0];
  assert.equal(item.coordinates, null);
  assert.equal(item.verificationStatus, 'unresolved');
});

test('owner can explicitly retry location lookup and other owners cannot edit it', async () => {
  const created = (await request('', { method: 'POST', data: baseListing })).body;
  const otherToken = jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'subleaser' }, process.env.JWT_SECRET);
  assert.equal((await request(`/${created._id}`, { method: 'PUT', auth: otherToken, data: baseListing, recheckLocation: 'true' })).status, 403);
  assert.equal(geoCalls, 1);
  assert.equal((await request(`/${created._id}`, { method: 'PUT', data: baseListing, recheckLocation: 'true' })).status, 200);
  assert.equal(geoCalls, 2);
  assert.equal((await request(`/${created._id}`, { method: 'PUT', data: baseListing, recheckLocation: 'maybe' })).status, 400);
});

test('typed location schema rejects invalid coordinates and property types', async () => {
  const location = await resolveLocation(fixtureAddress);
  location.coordinates.latitude = 91;
  await assert.rejects(() => seed({ location }), mongoose.Error.ValidationError);
  await assert.rejects(() => seed({ propertyType: 'castle' }), mongoose.Error.ValidationError);
});

test('legacy documents without revision can be edited and gain an atomic revision', async () => {
  const record = await Apartment.collection.insertOne({ ...baseListing, owner: owner._id });
  const updated = await request(`/${record.insertedId}`, { method: 'PUT', data: baseListing });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  const saved = await Apartment.findById(record.insertedId).select('+revision +location');
  assert.equal(saved.revision, 1);
  assert.equal(saved.location.mapStatus, 'resolved');
  assert.equal(updated.body.revision, undefined);
});

test('frontend search loader joins real search and database facets without fixture fallback', async () => {
  const { loadSearch, groupMapListings } = await import('../../client/src/utils/searchResults.js');
  await seed({ propertyName: 'Database Integration House', propertyType: 'house', pricePerMonth: 900 });
  await seed({ propertyName: 'Database Integration Condo', propertyType: 'condo', pricePerMonth: 1400 });
  const api = async (url, options) => {
    const res = await fetch(`${baseUrl.replace('/api/properties', '')}${url}`, {
      ...options, headers: { Authorization: `Bearer ${viewerToken}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  };
  const data = await loadSearch(api, new URLSearchParams('maxPrice=1000&previewState=error'));
  assert.equal(data.results.total, 1);
  assert.equal(data.results.pageSize, 6);
  assert.equal(data.results.items[0].name, 'Database Integration House');
  assert.deepEqual(data.filters.propertyType.map(x => x.value).sort(), ['condo', 'house']);
  assert.deepEqual(groupMapListings(data.results.items), []);
  await assert.rejects(loadSearch(api, new URLSearchParams('maxPrice=-1')));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(loadSearch(api, new URLSearchParams(), { signal: controller.signal }), { name: 'AbortError' });
});

test('readiness audit counts legacy and incompatible records without modifying data', async () => {
  const { databaseReadiness } = require('../utils/databaseReadiness');
  await seed({ propertyType: 'house' });
  await seed({ status: 'taken' });
  await Apartment.collection.insertMany([
    { status: 'available', address: 'Synthetic legacy record', coordinates: [1, 2], photos: 'incompatible' },
    { address: 'Synthetic missing status' },
  ]);
  const before = await Apartment.collection.find({}).toArray();
  const report = await databaseReadiness(Apartment.collection);
  assert.equal(report.total, 4);
  assert.equal(report.available, 2);
  assert.equal(report.taken, 1);
  assert.equal(report.excludedStatus, 1);
  assert.equal(report.availableMalformed, 1);
  assert.equal(report.availableLegacyCoordinates, 1);
  assert.equal(report.availableUnresolved, 2);
  assert.equal(report.availableWithoutPropertyType, 1);
  assert.deepEqual(await Apartment.collection.find({}).toArray(), before);
  assert.ok(Object.values(report).every(value => typeof value === 'number'));
});
