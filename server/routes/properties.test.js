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
const { fixtureAddress, fixtureLocation } = require('../test-support/locationFixtures');
const { resolveGeographicLocation } = require('../utils/listingLocation');
const { photoBytes, fixturePhoto } = require('../test-support/photoFixtures');

let database, server, baseUrl, owner, token, viewerToken;
let geoCalls = 0;
let photoUploads = 0, removedPhotoIds = [];
let delayAddress = null, releaseDelayed, enteredDelayed, locationScenario;
const baseListing = {
  address: fixtureAddress, bedrooms: 2, bathrooms: 1, pricePerMonth: 1000,
  leaseOwner: 'Synthetic Test Owner', availableFrom: '2026-11-01', availableUntil: '2027-05-01',
  description: 'Synthetic listing used only for local tests.',
  listingType: 'entire', status: 'available', parking: false, petsAllowed: false,
};

async function resolveLocation(address) {
  if (address === delayAddress) {
    enteredDelayed();
    await new Promise((resolve) => { releaseDelayed = resolve; });
  }
  if (locationScenario === 'geographic_only') {
    return resolveGeographicLocation(address, { geocodeAddress: async () => {
      geoCalls++;
      return (await fixtureLocation(address)).geocoding;
    } });
  }
  geoCalls++;
  if (locationScenario === 'no_evidence') return null;
  if (['geographic_amenity', 'geographic_wrong_number'].includes(locationScenario)) {
    const evidence = (await fixtureLocation(address)).geocoding;
    const candidate = { ...evidence.candidates[0], precision: 'amenity', ...(locationScenario === 'geographic_wrong_number' ? { houseNumber: '999999' } : {}) };
    return resolveGeographicLocation(address, { geocodeAddress: async () => ({ status: 'multiple_candidates', candidates: [{ ...candidate, matchType: 'inner_part' }, candidate] }) });
  }
  return fixtureLocation(address, locationScenario);
}

before(async () => {
  // No .env is loaded. A fresh local mongod is the only database this suite uses.
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, '../node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  process.env.JWT_SECRET = 'synthetic-test-secret';
  const app = express();
  app.use(express.json());
  app.use('/api/profile', require('./profile'));
  const adapters = {
    resolveLocation,
    uploadFiles: async (files) => {
      photoUploads += files.length;
      return files.map((file, index) => ({ ...fixturePhoto, publicId: index === 0 ? 'fixture-photo' : `fixture-photo-${index + 1}` }));
    },
    removePhotos: async (photos) => { removedPhotoIds.push(...photos.map((photo) => photo.publicId)); },
  };
  // Exercise both configured values and the unset default without reading .env.
  const previousSetting = process.env.ADDRESS_VERIFICATION_ENABLED;
  try {
    process.env.ADDRESS_VERIFICATION_ENABLED = 'true';
    app.use('/api/properties', createPropertiesRouter(adapters));
    process.env.ADDRESS_VERIFICATION_ENABLED = 'false';
    app.use('/api/properties-unchecked', createPropertiesRouter(adapters));
    delete process.env.ADDRESS_VERIFICATION_ENABLED;
    app.use('/api/properties-default', createPropertiesRouter(adapters));
  } finally {
    if (previousSetting === undefined) delete process.env.ADDRESS_VERIFICATION_ENABLED;
    else process.env.ADDRESS_VERIFICATION_ENABLED = previousSetting;
  }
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
  photoUploads = 0;
  removedPhotoIds = [];
  delayAddress = null;
  locationScenario = 'verified';
});

async function request(suffix = '', { auth = token, data, method = 'GET', recheckLocation, photos = method === 'POST' ? [photoBytes] : [], keepPhotos = ['fixture-photo'], photoType = 'image/png', verification = 'enabled' } = {}) {
  const headers = auth ? { Authorization: `Bearer ${auth}` } : {};
  let body;
  if (data) {
    body = new FormData();
    body.set('data', JSON.stringify(data));
    body.set('keepPhotos', JSON.stringify(keepPhotos));
    photos.forEach((bytes) => body.append('photos', new Blob([bytes], { type: photoType }), 'synthetic.png'));
    if (recheckLocation !== undefined) body.set('recheckLocation', recheckLocation);
  }
  const url = verification === 'enabled' ? baseUrl : `${baseUrl}-${verification}`;
  const result = await fetch(`${url}${suffix}`, { method, headers, body });
  return { status: result.status, body: await result.json() };
}

async function seed(overrides = {}) {
  return Apartment.create({ ...baseListing, photos: [fixturePhoto], owner: owner._id, ...overrides });
}

test('posting caps bedrooms and bathrooms at ten', async () => {
  for (const [field, value] of [['bedrooms', '11'], ['bathrooms', '10.5']]) {
    const result = await request('', { method: 'POST', data: { ...baseListing, [field]: value } });
    assert.equal(result.status, 400);
    assert.equal(result.body.field, field);
  }
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
  assert.equal(await Apartment.countDocuments(), 0);

  for (const bathrooms of ['9.5', '10']) {
    const result = await request('', { method: 'POST', data: { ...baseListing, bedrooms: '10', bathrooms } });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    assert.equal(result.body.bedrooms, 10);
    assert.equal(result.body.bathrooms, Number(bathrooms));
  }
});

test('posting with a country choice respects the configured U.S. verification scope', async () => {
  const international = { ...baseListing, address: '123 Example Street, Example City, Canada', countryCode: 'CA' };
  const rejected = await request('', { method: 'POST', data: international });
  assert.equal(rejected.status, 422);
  assert.equal(rejected.body.field, 'countryCode');
  assert.equal(await Apartment.countDocuments(), 0);
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);

  const unchecked = await request('', { method: 'POST', data: international, verification: 'unchecked' });
  assert.equal(unchecked.status, 201);
  assert.equal(unchecked.body.address, international.address);
  assert.equal(geoCalls, 0);

  const verified = await request('', { method: 'POST', data: { ...baseListing, countryCode: 'US' } });
  assert.equal(verified.status, 201);
  assert.equal(verified.body.address, fixtureAddress);
  assert.equal(geoCalls, 1);
});

test('false and unset verification settings allow fabricated addresses without provider calls or forged map evidence', async () => {
  locationScenario = 'provider_error';
  for (const verification of ['unchecked', 'default']) {
    const data = {
      ...baseListing, address: 'Fabricated synthetic address',
      addressVerificationEnabled: true,
      location: await fixtureLocation(fixtureAddress),
      coordinates: { latitude: 40.8, longitude: -77.86 }, distanceFromCampus: 1,
    };
    const created = await request('', { method: 'POST', data, verification });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const saved = await Apartment.findById(created.body._id).select('+location');
    assert.equal(saved.address, data.address);
    assert.equal(saved.location, null);
    assert.equal(saved.coordinates, null);
    assert.equal(saved.distanceFromCampus, null);
    assert.equal(saved.photos.length, 1);
    const item = (await request('/search')).body.items.find((entry) => entry._id === created.body._id);
    assert.equal(item.mapStatus, 'unresolved');
    assert.equal(item.verificationStatus, 'unresolved');
    assert.equal(item.coordinates, null);
    assert.equal(item.distance, null);
    const updated = await request(`/${saved._id}`, {
      method: 'PUT', data: { ...data, description: 'Edited without checking.' },
      recheckLocation: 'true', verification,
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
  }
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 2);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 2);
});

test('disabled verification preserves unchanged location evidence and clears it when the address changes', async () => {
  const existing = await seed({
    location: await fixtureLocation(fixtureAddress),
    coordinates: [-77.86, 40.8], distanceFromCampus: 1,
  });
  const before = await Apartment.findById(existing._id).select('+location').lean();
  const unchanged = await request(`/${existing._id}`, {
    method: 'PUT', data: { ...baseListing, pricePerMonth: 1100 }, verification: 'unchecked', recheckLocation: 'true',
  });
  assert.equal(unchanged.status, 200, JSON.stringify(unchanged.body));
  assert.deepEqual((await Apartment.findById(existing._id).select('+location').lean()).location, before.location);
  const changed = await request(`/${existing._id}`, {
    method: 'PUT', data: { ...baseListing, address: 'Another fabricated synthetic address', location: before.location }, verification: 'unchecked',
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  const saved = await Apartment.findById(existing._id).select('+location');
  assert.equal(saved.location, null);
  assert.equal(saved.coordinates, null);
  assert.equal(saved.distanceFromCampus, null);
  assert.equal(geoCalls, 0);
  const item = (await request('/search')).body.items[0];
  assert.equal(item.mapStatus, 'unresolved');
  assert.equal(item.coordinates, null);
  assert.equal(item.verificationStatus, 'unresolved');
});

test('disabled verification still enforces required fields, photos, authentication and ownership', async () => {
  const existing = await seed();
  const before = await Apartment.findById(existing._id).lean();
  for (const [method, suffix] of [['POST', ''], ['PUT', `/${existing._id}`]]) {
    const options = { method, verification: 'unchecked', data: baseListing };
    assert.equal((await request(suffix, { ...options, auth: null })).status, 401);
    assert.equal((await request(suffix, { ...options, auth: viewerToken })).status, 403);
    for (const field of ['address', 'description', 'bedrooms', 'bathrooms', 'pricePerMonth', 'leaseOwner', 'availableFrom', 'availableUntil']) {
      assert.equal((await request(suffix, { ...options, data: { ...baseListing, [field]: '' } })).status, 400, `${method}: ${field}`);
    }
    assert.equal((await request(suffix, { ...options, data: { ...baseListing, availableUntil: baseListing.availableFrom } })).status, 400);
    const noPhotos = await request(suffix, { ...options, photos: [], keepPhotos: [] });
    assert.equal(noPhotos.status, 400);
    assert.equal(noPhotos.body.code, 'photos_required');
  }
  const otherToken = jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'subleaser' }, process.env.JWT_SECRET);
  assert.equal((await request(`/${existing._id}`, { method: 'PUT', verification: 'unchecked', auth: otherToken, data: baseListing })).status, 403);
  assert.deepEqual(await Apartment.findById(existing._id).lean(), before);
  assert.equal(await Apartment.countDocuments(), 1);
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
});

test('reenabling verification checks previously unchecked listings and clients cannot switch it off', async () => {
  const created = await request('', { method: 'POST', data: baseListing, verification: 'unchecked' });
  assert.equal(created.status, 201);
  const before = await Apartment.findById(created.body._id).select('+location').lean();
  locationScenario = 'no_match';
  const data = { ...baseListing, addressVerificationEnabled: false, location: await fixtureLocation(fixtureAddress) };
  assert.equal((await request('', { method: 'POST', data })).status, 422);
  const rejected = await request(`/${created.body._id}`, { method: 'PUT', data });
  assert.equal(rejected.status, 422);
  assert.deepEqual(await Apartment.findById(created.body._id).select('+location').lean(), before);
  locationScenario = 'geographic_only';
  const accepted = await request(`/${created.body._id}`, { method: 'PUT', data: baseListing });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
  assert.equal((await Apartment.findById(created.body._id).select('+location')).location.verificationStatus, 'geographic_match');
  assert.equal(geoCalls, 3);
});

test('geographic-only publication persists a listing and reuses its unchanged address on edit', async () => {
  locationScenario = 'geographic_only';
  const created = await request('', { method: 'POST', data: baseListing });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const saved = await Apartment.findById(created.body._id).select('+location');
  assert.equal(saved.location.verificationStatus, 'geographic_match');
  assert.equal(saved.location.postal.status, 'not_checked');
  assert.equal(saved.location.mapStatus, 'resolved');
  assert.equal(geoCalls, 1);
  const edited = await request(`/${saved._id}`, { method: 'PUT', data: { ...baseListing, description: 'Updated synthetic listing.' } });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  assert.equal(geoCalls, 1);
});

test('incomplete create/edit addresses cannot call the provider, upload photos or change storage; corrected input can save', async () => {
  locationScenario = 'geographic_only';
  const incomplete = { ...baseListing, address: '123 Street Name Here' };
  const rejected = await request('', { method: 'POST', data: incomplete });
  assert.equal(rejected.status, 422);
  assert.equal(rejected.body.code, 'address_not_verified');
  assert.equal(rejected.body.field, 'address');
  assert.match(rejected.body.error, /street number and street, city, state ZIP code/);
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
  assert.equal(await Apartment.countDocuments(), 0);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 0);

  const created = await request('', { method: 'POST', data: baseListing });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const before = await Apartment.findById(created.body._id).select('+location +revision').lean();
  const edit = await request(`/${created.body._id}`, { method: 'PUT', data: incomplete, photos: [photoBytes] });
  assert.equal(edit.status, 422);
  assert.equal(edit.body.field, 'address');
  assert.equal(geoCalls, 1);
  assert.equal(photoUploads, 1);
  assert.deepEqual(await Apartment.findById(created.body._id).select('+location +revision').lean(), before);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 1);
});

test('a matching amenity can publish despite a weaker alternative; wrong building numbers cannot upload or save', async () => {
  locationScenario = 'geographic_wrong_number';
  const rejected = await request('', { method: 'POST', data: baseListing });
  assert.equal(rejected.status, 422);
  assert.equal(photoUploads, 0);
  assert.equal(await Apartment.countDocuments(), 0);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 0);
  locationScenario = 'geographic_amenity';
  const created = await request('', { method: 'POST', data: baseListing });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const saved = await Apartment.findById(created.body._id).select('+location');
  assert.equal(saved.location.verificationStatus, 'geographic_match');
  assert.equal(saved.location.selectedCandidateIndex, 1);
  assert.equal(saved.location.geocoding.candidates[1].precision, 'amenity');
  assert.equal(saved.location.geocoding.candidates[1].houseNumber, '100');
  assert.equal(saved.location.postal.status, 'not_checked');
});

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

test('new utility choices persist and filter independently while combined legacy choices remain editable', async () => {
  const legacy = await seed({ utilities: ['gas/heat'] });
  const legacyEdit = await request(`/${legacy._id}`, { method: 'PUT', data: { ...baseListing, utilities: ['gas/heat'] } });
  assert.equal(legacyEdit.status, 200, JSON.stringify(legacyEdit.body));
  assert.deepEqual(legacyEdit.body.utilities, ['gas/heat']);

  const utilities = ['gas', 'heat', 'hot-water', 'cable-tv'];
  const created = await request('', { method: 'POST', data: { ...baseListing, utilities } });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.deepEqual((await request(`/${created.body._id}`)).body.utilities, utilities);

  const gasOnly = await seed({ utilities: ['gas'] });
  const gasSearch = await request('/search?utilities=gas');
  assert.equal(gasSearch.status, 200, JSON.stringify(gasSearch.body));
  assert.deepEqual(new Set(gasSearch.body.items.map(({ _id }) => _id)), new Set([created.body._id, String(gasOnly._id)]));
  const heatSearch = await request('/search?utilities=heat,hot-water,cable-tv');
  assert.equal(heatSearch.status, 200, JSON.stringify(heatSearch.body));
  assert.deepEqual(heatSearch.body.items.map(({ _id }) => _id), [created.body._id]);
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

test('the first page can include locations beyond the card pagination limit', async () => {
  const coordinates = { latitude: 40.8, longitude: -77.86 };
  const location = { mapStatus: 'resolved', coordinates };
  const available = Array.from({ length: 59 }, (_, index) => ({
    ...baseListing, owner: owner._id, propertyName: `Map fixture ${index + 1}`, pricePerMonth: index + 1,
    photos: [fixturePhoto, { ...fixturePhoto, publicId: 'second-fixture-photo' }],
    location: index === 0 ? { mapStatus: 'unresolved' }
      : index === 1 ? { ...location, coordinates: { ...coordinates, latitude: 100 } } : location,
  }));
  available[57].photos = 'legacy photo data';
  available[57].propertyName = 58;
  await Apartment.collection.insertMany([...available, { ...baseListing, status: 'taken', location }]);

  const { status, body } = await request('/search?pageSize=6&sort=price_asc&includeMap=true');
  assert.equal(status, 200);
  assert.equal(body.items.length, 6);
  assert.equal(body.items[0].photos.length, 2);
  assert.equal(body.mapScope, 'all_results');
  assert.equal(body.total, 59);
  assert.equal(body.map.total, body.total);
  assert.deepEqual(body.map.items.map(({ pricePerMonth }) => pricePerMonth), Array.from({ length: 57 }, (_, index) => index + 3));
  const last = body.map.items.at(-1);
  assert.deepEqual(body.map.items.at(-2).photos, []);
  assert.equal(body.map.items.at(-2).name, fixtureAddress);
  assert.deepEqual(last.coordinates, coordinates);
  assert.deepEqual(last.photos, [{ url: fixturePhoto.url }]);
  for (const field of ['location', 'owner', 'leaseOwner', 'description']) assert.equal(last[field], undefined);

  const filtered = (await request('/search?minPrice=58&sort=price_asc&includeMap=true')).body;
  assert.deepEqual(filtered.map.items.map(({ _id }) => _id), filtered.items.map(({ _id }) => _id));
  assert.deepEqual((await request('/search?minPrice=60&includeMap=true')).body.map, { items: [], total: 0 });
  const next = (await request('/search?page=2&pageSize=6&sort=price_asc')).body;
  assert.equal(next.mapScope, 'current_page');
  assert.equal(next.map, undefined);
  assert.equal(next.items[0].pricePerMonth, 7);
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
  for (const suffix of ['/search?pageSize=1000', '/search?parking=maybe', '/search?q=x&q=y', '/search?sort=bad', '/search?includeMap=all', '/search?owner=x', '/filters?q=x']) {
    assert.equal((await request(suffix)).status, 400, suffix);
  }
  assert.equal(geoCalls, 0);
});

test('required listing fields reject missing, blank and null values on create and edit', async () => {
  const existing = await seed();
  const before = await Apartment.findById(existing._id).lean();
  const required = ['address', 'bedrooms', 'bathrooms', 'pricePerMonth', 'leaseOwner', 'availableFrom', 'availableUntil', 'description'];
  for (const field of required) {
    for (const value of [undefined, '', null, '   ']) {
      const data = { ...baseListing, [field]: value };
      for (const [method, suffix] of [['POST', ''], ['PUT', `/${existing._id}`]]) {
        const result = await request(suffix, { method, data });
        assert.equal(result.status, 400, `${method}: ${field} = ${JSON.stringify(value)}`);
      }
    }
  }
  assert.equal(geoCalls, 0, 'Invalid input must be rejected before providers run');
  assert.equal(await Apartment.countDocuments(), 1);
  assert.deepEqual(await Apartment.findById(existing._id).lean(), before);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 0);
});

test('a minimal listing accepts zero numeric values and optional details stay optional', async () => {
  const data = { ...baseListing, bedrooms: 0, bathrooms: 0, pricePerMonth: 0 };
  const created = await request('', { method: 'POST', data });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const edited = await request(`/${created.body._id}`, { method: 'PUT', data });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  for (const field of ['bedrooms', 'bathrooms', 'pricePerMonth']) assert.equal(edited.body[field], 0);
  assert.equal(edited.body.photos.length, 1);
  assert.equal(edited.body.securityDeposit, null);
  assert.equal(edited.body.managementCompany, '');
  assert.equal(edited.body.description, data.description);
});

test('edits preserve metadata and ignore client-supplied verification; invalid address edits leave storage unchanged', async () => {
  const created = (await request('', { method: 'POST', data: { ...baseListing, propertyName: 'Original', propertyType: 'house', location: { verificationStatus: 'forged' } } })).body;
  const updated = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, pricePerMonth: 1100 } });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.propertyName, 'Original');
  assert.equal(updated.body.propertyType, 'house');
  assert.equal(updated.body.location, undefined);
  assert.equal(geoCalls, 1);
  locationScenario = 'no_match';
  const changed = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: 'No match synthetic address', location: { verificationStatus: 'verified_existing' } } });
  assert.equal(changed.status, 422, JSON.stringify(changed.body));
  assert.equal(geoCalls, 2);
  const item = (await request('/search')).body.items[0];
  assert.equal(item.address, baseListing.address);
  assert.equal(item.pricePerMonth, 1100);
  assert.deepEqual(item.coordinates, { latitude: 40.8, longitude: -77.86 });
  assert.equal(item.verificationStatus, 'verified_existing');
});

test('creation requires an uploaded photo, ignores forged stored photos, and rejects non-image files', async () => {
  for (const options of [{ photos: [] }, { photos: [photoBytes], photoType: 'text/plain' }]) {
    const result = await request('', { method: 'POST', data: { ...baseListing, photos: [fixturePhoto] }, ...options });
    assert.equal(result.status, 400);
    assert.equal(result.body.code, 'photos_required');
    assert.equal(result.body.field, 'photos');
    assert.equal(result.body.error, 'Please add at least one photo.');
  }
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
  assert.equal(await Apartment.countDocuments(), 0);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 0);
});

test('editing must retain or replace a photo; removing the last one cannot change stored data', async () => {
  const existing = await seed({ location: await fixtureLocation(fixtureAddress) });
  const before = await Apartment.findById(existing._id).lean();
  for (const keepPhotos of [[], ['not-this-listings-photo']]) {
    const rejected = await request(`/${existing._id}`, { method: 'PUT', data: baseListing, keepPhotos });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.field, 'photos');
  }
  assert.deepEqual(await Apartment.findById(existing._id).lean(), before);
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
  assert.deepEqual(removedPhotoIds, []);
  const kept = await request(`/${existing._id}`, { method: 'PUT', data: baseListing });
  assert.equal(kept.status, 200);
  assert.equal(kept.body.photos.length, 1);
  const replaced = await request(`/${existing._id}`, { method: 'PUT', data: baseListing, keepPhotos: [], photos: [photoBytes] });
  assert.equal(replaced.status, 200);
  assert.equal(replaced.body.photos.length, 1);
  assert.equal(photoUploads, 1);
  assert.deepEqual(removedPhotoIds, ['fixture-photo']);
});

test('a delayed address lookup cannot overwrite a newer edit', async () => {
  const created = await seed();
  delayAddress = 'Delayed synthetic address';
  const entered = new Promise((resolve) => { enteredDelayed = resolve; });
  const slow = request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: delayAddress } });
  await entered;
  const fast = await request(`/${created._id}`, { method: 'PUT', data: { ...baseListing, address: 'Newer synthetic address' } });
  releaseDelayed();
  const stale = await slow;
  assert.equal(fast.status, 200);
  assert.equal(stale.status, 409);
  const saved = await Apartment.findById(created._id).select('+location');
  assert.equal(saved.address, 'Newer synthetic address');
  assert.deepEqual(saved.location.coordinates.toObject(), { latitude: 40.8, longitude: -77.86 });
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

test('unverified addresses cannot create listings or change an existing listing, even with forged evidence', async () => {
  const existing = await seed({ location: await fixtureLocation(fixtureAddress) });
  const before = await Apartment.findById(existing._id).lean();
  for (const scenario of ['no_match', 'ambiguous', 'street', 'low_confidence', 'postal_conflict', 'missing_unit', 'undeliverable', 'provider_error', 'postal_error', 'not_configured', 'policy_missing', 'no_evidence']) {
    locationScenario = scenario;
    const data = { ...baseListing, address: 'Rejected synthetic address', location: { verificationStatus: 'verified_existing' }, pricePerMonth: 1200 };
    for (const [method, suffix] of [['POST', ''], ['PUT', `/${existing._id}`]]) {
      const result = await request(suffix, { method, data });
      assert.equal(result.status, ['provider_error', 'postal_error', 'not_configured', 'policy_missing', 'no_evidence'].includes(scenario) ? 503 : 422, `${method}: ${scenario}`);
      assert.equal(result.body.field, 'address');
      assert.match(result.body.error, /Address couldn't be verified/);
    }
  }
  assert.equal(await Apartment.countDocuments(), 1);
  assert.deepEqual(await Apartment.findById(existing._id).lean(), before);
  assert.equal((await userModels.subleaser.findById(owner._id)).properties.length, 0);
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

test('owner deletion removes only that listing, its profile link and its photos without verification', async () => {
  // An unverified listing can be deleted even when providers are unavailable.
  const existing = await seed();
  const kept = await seed({ photos: [{ ...fixturePhoto, publicId: 'keep-this-photo' }] });
  await userModels.subleaser.updateOne({ _id: owner._id }, { $set: { properties: [existing._id, kept._id] } });
  locationScenario = 'provider_error';
  const deleted = await request(`/${existing._id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
  assert.deepEqual(deleted.body, { deleted: true });
  assert.equal(await Apartment.findById(existing._id), null);
  assert.ok(await Apartment.findById(kept._id));
  assert.deepEqual((await userModels.subleaser.findById(owner._id)).properties.map(String), [String(kept._id)]);
  assert.deepEqual(removedPhotoIds, ['fixture-photo']);
  assert.equal(geoCalls, 0);
  assert.equal(photoUploads, 0);
  assert.equal((await request(`/${existing._id}`)).status, 404);
  assert.deepEqual((await request()).body.map((item) => item._id), [String(kept._id)]);
  assert.deepEqual((await request('/search')).body.items.map((item) => item._id), [String(kept._id)]);
  const profile = await fetch(baseUrl.replace('/properties', '/profile'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(profile.status, 200);
  assert.deepEqual((await profile.json()).properties.map((item) => item._id), [String(kept._id)]);
  assert.equal((await request(`/${existing._id}`, { method: 'DELETE' })).status, 404);
  assert.deepEqual(removedPhotoIds, ['fixture-photo'], 'A repeat request must not repeat photo cleanup');
});

test('deletion rejects unauthenticated users, sublessees, different owners and invalid IDs without side effects', async () => {
  const existing = await seed();
  await userModels.subleaser.updateOne({ _id: owner._id }, { $push: { properties: existing._id } });
  const before = await Apartment.findById(existing._id).lean();
  const otherToken = jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'subleaser' }, process.env.JWT_SECRET);
  for (const [auth, status] of [[null, 401], [viewerToken, 403], [otherToken, 403]]) {
    assert.equal((await request(`/${existing._id}`, { method: 'DELETE', auth })).status, status);
  }
  for (const id of ['invalid-id', String(new mongoose.Types.ObjectId())]) {
    assert.equal((await request(`/${id}`, { method: 'DELETE' })).status, 404);
  }
  assert.deepEqual(await Apartment.findById(existing._id).lean(), before);
  assert.deepEqual((await userModels.subleaser.findById(owner._id)).properties.map(String), [String(existing._id)]);
  assert.deepEqual(removedPhotoIds, []);
  assert.equal(geoCalls, 0);
});

test('deletion tolerates legacy records without photos or a matching owner link', async () => {
  const existing = await Apartment.collection.insertOne({ ...baseListing, owner: owner._id });
  assert.equal((await request(`/${existing.insertedId}`, { method: 'DELETE' })).status, 200);
  assert.equal(await Apartment.countDocuments(), 0);
  assert.deepEqual((await userModels.subleaser.findById(owner._id)).properties, []);
  assert.deepEqual(removedPhotoIds, []);
});

test('a pending edit cannot recreate a deleted listing and cleans up its uploaded photos', async () => {
  const existing = await seed();
  delayAddress = 'Delayed synthetic address';
  const entered = new Promise((resolve) => { enteredDelayed = resolve; });
  const slow = request(`/${existing._id}`, { method: 'PUT', data: { ...baseListing, address: delayAddress }, photos: [photoBytes], keepPhotos: [] });
  await entered;
  const deleted = await request(`/${existing._id}`, { method: 'DELETE' });
  releaseDelayed();
  const stale = await slow;
  assert.equal(deleted.status, 200);
  assert.equal(stale.status, 409);
  assert.equal(await Apartment.countDocuments(), 0);
  assert.equal(photoUploads, 1);
  assert.deepEqual(removedPhotoIds, ['fixture-photo', 'fixture-photo']);
});

test('typed location schema rejects invalid coordinates and property types', async () => {
  const location = await resolveLocation(fixtureAddress);
  location.coordinates.latitude = 91;
  await assert.rejects(() => seed({ location }), mongoose.Error.ValidationError);
  await assert.rejects(() => seed({ propertyType: 'castle' }), mongoose.Error.ValidationError);
  await assert.rejects(() => seed({ description: '   ' }), mongoose.Error.ValidationError);
});

test('legacy documents without revision can be edited and gain an atomic revision', async () => {
  const record = await Apartment.collection.insertOne({ ...baseListing, owner: owner._id });
  const updated = await request(`/${record.insertedId}`, { method: 'PUT', data: baseListing, photos: [photoBytes] });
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
