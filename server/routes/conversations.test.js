const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Conversation, Message } = require('../models/Conversation');
const { Apartment } = require('../models/Apartment');
const { userModels } = require('../models/User');

let database, server, base, owner, renter, other, listing;
function token(user, role) { return jwt.sign({ id: user.id, role }, process.env.JWT_SECRET); }
async function request(suffix = '', { auth = token(renter, 'sublessee'), method = 'GET', data } = {}) {
  const response = await fetch(base + suffix, { method, headers: { ...(auth ? { Authorization: `Bearer ${auth}` } : {}), 'Content-Type': 'application/json' }, ...(data !== undefined ? { body: JSON.stringify(data) } : {}) });
  return { status: response.status, body: await response.json() };
}
async function start() {
  const result = await request('', { method: 'POST', data: { listingId: listing.id } });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return result.body._id;
}
async function send(id, body = 'Synthetic inquiry for a local test.', options = {}) {
  return request(`/${id}/messages`, { method: 'POST', data: { body, clientMessageId: randomUUID() }, ...options });
}
before(async () => {
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, '../node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  process.env.JWT_SECRET = 'synthetic-messaging-test-secret';
  await Promise.all([Conversation.init(), Message.init()]);
  const app = express();
  app.use('/api/conversations', require('./conversations'));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api/conversations`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
});
beforeEach(async () => {
  await Promise.all([Conversation.deleteMany({}), Message.deleteMany({}), Apartment.deleteMany({}), userModels.subleaser.deleteMany({}), userModels.sublessee.deleteMany({})]);
  owner = await userModels.subleaser.create({ Name: 'Synthetic Poster', userName: 'poster', password: 'not-a-real-password' });
  [renter, other] = await userModels.sublessee.create([
    { Name: 'Synthetic Renter', userName: 'renter', password: 'not-a-real-password' },
    { Name: 'Other Synthetic Renter', userName: 'other', password: 'not-a-real-password' },
  ]);
  listing = await Apartment.create({ owner: owner._id, address: '100 Synthetic Street, Example City, PA 00000', leaseOwner: 'An unrelated free-text name', description: 'Synthetic listing.', bedrooms: 1, bathrooms: 1, pricePerMonth: 800, availableFrom: '2027-01-01', availableUntil: '2027-08-01' });
});

test('opening/reopening concurrently reuses one conversation with the actual listing owner', async () => {
  const results = await Promise.all(Array.from({ length: 5 }, start));
  assert.equal(new Set(results).size, 1);
  assert.equal(await Conversation.countDocuments(), 1);
  const conversation = (await request()).body.items[0];
  assert.equal(conversation.otherParticipant.name, owner.Name);
  assert.equal(conversation.lastMessage, null);
  assert.equal(conversation.listing._id, listing.id);
  assert.equal(JSON.stringify(conversation).includes('password'), false);
  assert.equal(JSON.stringify(conversation).includes('sublesseeId'), false);
});

test('both participants exchange persisted text with sender identity derived only from authentication', async () => {
  const id = await start();
  assert.equal((await send(id, '  Synthetic question\nabout a listing.  ')).status, 201);
  const reply = await request(`/${id}/messages`, { method: 'POST', auth: token(owner, 'subleaser'), data: { body: '<script>plain text only</script>', clientMessageId: randomUUID(), senderId: renter.id, senderRole: 'sublessee' } });
  assert.equal(reply.status, 201);
  const renterView = (await request(`/${id}/messages`)).body;
  const ownerView = (await request(`/${id}/messages`, { auth: token(owner, 'subleaser') })).body;
  assert.deepEqual(renterView.items.map((m) => m.isMine), [true, false]);
  assert.deepEqual(ownerView.items.map((m) => m.isMine), [false, true]);
  assert.equal(renterView.items[0].body, 'Synthetic question\nabout a listing.');
  assert.equal(ownerView.items[1].body, '<script>plain text only</script>');
  assert.equal((await request('', { auth: token(owner, 'subleaser') })).body.items[0].lastMessage.body, reply.body.body);
});

test('authentication and participant boundaries hide other conversations and reject forged access', async () => {
  const id = await start();
  await send(id);
  assert.equal((await request('', { auth: null })).status, 401);
  assert.equal((await request(`/${id}/messages`, { auth: token(other, 'sublessee') })).status, 404);
  assert.equal((await send(id, 'Unauthorized', { auth: token(other, 'sublessee') })).status, 404);
  assert.equal((await request('', { auth: token(other, 'sublessee') })).body.total, 0);
  // Same ObjectId under the wrong role must not grant access to a participant.
  await userModels.sublessee.create({ _id: owner._id, Name: 'Same ID, different role', userName: 'collision', password: 'synthetic' });
  assert.equal((await request(`/${id}/messages`, { auth: token(owner, 'sublessee') })).status, 404);
  assert.equal((await request('/bad-id/messages')).status, 404);
  await userModels.sublessee.deleteOne({ _id: renter._id });
  assert.equal((await request(`/${id}/messages`)).status, 401);
  assert.equal(await Message.countDocuments(), 1);
});

test('new inquiries reject wrong roles, invalid/missing/taken listings, self-contact and missing owners', async () => {
  const post = (data, auth) => request('', { method: 'POST', data, ...(auth ? { auth } : {}) });
  assert.equal((await post({ listingId: listing.id }, token(owner, 'subleaser'))).status, 403);
  assert.equal((await post({ listingId: { $ne: null } })).status, 400);
  assert.equal((await post({ listingId: new mongoose.Types.ObjectId().toString() })).status, 404);
  listing.status = 'taken'; await listing.save();
  assert.equal((await post({ listingId: listing.id })).status, 409);
  listing.status = 'available'; listing.owner = renter._id; await listing.save();
  assert.equal((await post({ listingId: listing.id })).status, 403);
  listing.owner = new mongoose.Types.ObjectId(); await listing.save();
  assert.equal((await post({ listingId: listing.id })).status, 409);
  assert.equal(await Conversation.countDocuments(), 0);
});

test('send retries are idempotent under concurrency and content reuse conflicts are explicit', async () => {
  const id = await start(), data = { body: 'One synthetic message.', clientMessageId: randomUUID() };
  const results = await Promise.all(Array.from({ length: 5 }, () => request(`/${id}/messages`, { method: 'POST', data })));
  assert.ok(results.every((r) => r.status === 201));
  assert.equal(new Set(results.map((r) => r.body._id)).size, 1);
  assert.equal(await Message.countDocuments(), 1);
  assert.equal((await request(`/${id}/messages`, { method: 'POST', data: { ...data, body: 'Different text.' } })).status, 409);
  for (const body of ['', ' \n ', null, {}, 'x'.repeat(2001)]) assert.equal((await send(id, body)).status, 400);
  assert.equal((await send(id, 'ok', { data: { body: 'ok', clientMessageId: 'not-a-uuid' } })).status, 400);
  assert.equal(await Message.countDocuments(), 1);
});

test('separate renters/listings create separate threads, ordered by activity and scoped to each inbox', async () => {
  const first = await start();
  const second = (await request('', { method: 'POST', auth: token(other, 'sublessee'), data: { listingId: listing.id } })).body._id;
  await send(first, 'First synthetic question.');
  await send(second, 'Second synthetic question.', { auth: token(other, 'sublessee') });
  const inbox = (await request('', { auth: token(owner, 'subleaser') })).body;
  assert.equal(inbox.total, 2);
  assert.deepEqual(inbox.items.map((c) => c._id), [second, first]);
  assert.equal((await request()).body.total, 1);
  assert.equal((await request('?page=0')).status, 400);
  assert.equal((await request('?page=1&page=2')).status, 400);
  assert.equal((await request('?page=2')).body.items.length, 0);
  const secondListing = await Apartment.create({ ...listing.toObject(), _id: new mongoose.Types.ObjectId(), address: '200 Synthetic Street, Example City, PA 00000' });
  const third = await request('', { method: 'POST', data: { listingId: secondListing.id } });
  assert.notEqual(third.body._id, first);
  assert.equal((await request()).body.total, 2);
});

test('malformed, non-object and oversized JSON stay within the private error boundary', async () => {
  for (const body of ['{invalid synthetic text', 'null', '[]', JSON.stringify({ body: 'x'.repeat(17000) })]) {
    const response = await fetch(base, { method: 'POST', headers: { Authorization: `Bearer ${token(renter, 'sublessee')}`, 'Content-Type': 'application/json' }, body });
    assert.equal(response.status, 400);
    assert.equal((await response.text()).includes('invalid synthetic text'), false);
  }
  assert.equal(await Conversation.countDocuments(), 0);
});

test('message history is bounded and paginates without repeats, including equal timestamps', async () => {
  const id = await start(), stamp = new Date('2026-10-28T12:00:00Z');
  await Message.insertMany(Array.from({ length: 57 }, (_, i) => ({ conversationId: id, senderId: renter._id, senderRole: 'sublessee', clientMessageId: randomUUID(), body: `Synthetic message ${i}`, createdAt: stamp })));
  const first = (await request(`/${id}/messages`)).body;
  const older = (await request(`/${id}/messages?before=${first.nextCursor}`)).body;
  assert.equal(first.items.length, 50);
  assert.equal(older.items.length, 7);
  assert.equal(older.nextCursor, null);
  assert.equal(new Set([...first.items, ...older.items].map((m) => m._id)).size, 57);
  assert.equal((await request(`/${id}/messages?before=invalid`)).status, 400);
  const otherId = (await request('', { method: 'POST', auth: token(other, 'sublessee'), data: { listingId: listing.id } })).body._id;
  assert.equal((await request(`/${otherId}/messages?before=${first.items[0]._id}`, { auth: token(other, 'sublessee') })).status, 400);
});

test('taken or removed listings retain existing messages and replies with unavailable context', async () => {
  const id = await start();
  listing.status = 'taken'; await listing.save();
  assert.equal(await start(), id);
  assert.equal((await send(id)).status, 201);
  await Apartment.deleteOne({ _id: listing._id });
  const history = (await request(`/${id}/messages`)).body;
  assert.equal(history.conversation.listing.exists, false);
  assert.equal(history.conversation.listing.available, false);
  assert.equal(history.conversation.listing.title, listing.address);
  assert.equal((await send(id, 'Synthetic reply after removal.', { auth: token(owner, 'subleaser') })).status, 201);
});

test('database failure returns a generic retryable error without exposing private message content', async () => {
  const id = await start(), original = Message.findOneAndUpdate;
  try {
    Message.findOneAndUpdate = () => { throw new Error('Sensitive synthetic failure detail'); };
    const result = await send(id);
    assert.equal(result.status, 503);
    assert.equal(result.body.error.includes('Sensitive'), false);
    assert.equal(await Message.countDocuments(), 0);
  } finally { Message.findOneAndUpdate = original; }
  assert.equal((await send(id)).status, 201);
});
