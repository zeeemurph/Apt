const express = require('express');
const mongoose = require('mongoose');
const requireAuth = require('../middleware/requireAuth');
const { Conversation, Message } = require('../models/Conversation');
const { Apartment } = require('../models/Apartment');
const { userModels } = require('../models/User');

const router = express.Router();
router.use(requireAuth);
router.use(express.json({ limit: '16kb' }));
router.use((req, res, next) => {
  if (req.method === 'POST' && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ error: 'Send valid conversation details.' });
  }
  next();
});
router.use(async (req, res, next) => {
  const Model = userModels[req.auth.role];
  if (!['subleaser', 'sublessee'].includes(req.auth.role) || !mongoose.isObjectIdOrHexString(req.auth.id) || !await Model.exists({ _id: req.auth.id })) {
    return res.status(401).json({ error: 'Please sign in again.' });
  }
  // Await the unique indexes before accepting concurrent start/send requests.
  await Promise.all([Conversation.init(), Message.init()]);
  next();
});

function participant(auth) {
  return { [auth.role === 'subleaser' ? 'subleaserId' : 'sublesseeId']: auth.id };
}
function summary(conversation, auth, listing, lastMessage = null) {
  const owner = auth.role === 'subleaser';
  return {
    _id: String(conversation._id),
    listing: { _id: String(conversation.listingId), title: listing?.propertyName || listing?.address || conversation.listingTitle, available: listing?.status === 'available', exists: !!listing },
    otherParticipant: { name: owner ? conversation.sublesseeName : conversation.subleaserName, role: owner ? 'sublessee' : 'subleaser' },
    lastActivityAt: conversation.lastActivityAt,
    lastMessage: lastMessage ? presentMessage(lastMessage, auth) : null,
  };
}
function presentMessage(message, auth) {
  return { _id: String(message._id), body: message.body, createdAt: message.createdAt, isMine: String(message.senderId) === auth.id && message.senderRole === auth.role };
}
async function ownConversation(id, auth) {
  return mongoose.isObjectIdOrHexString(id) ? Conversation.findOne({ _id: id, ...participant(auth) }).lean() : null;
}

router.post('/', async (req, res) => {
  if (req.auth.role !== 'sublessee') return res.status(403).json({ error: 'Only renters can start a listing conversation.' });
  if (!mongoose.isObjectIdOrHexString(req.body.listingId)) return res.status(400).json({ error: 'Choose a listing to message.' });
  const listing = await Apartment.findById(req.body.listingId).lean();
  if (!listing) return res.status(404).json({ error: 'This listing is no longer available.' });
  if (String(listing.owner) === req.auth.id) return res.status(403).json({ error: 'You cannot message your own listing.' });
  const key = { listingId: listing._id, subleaserId: listing.owner, sublesseeId: req.auth.id };
  let conversation = await Conversation.findOne(key).lean();
  if (!conversation) {
    if (listing.status !== 'available') return res.status(409).json({ error: 'This listing is no longer accepting new inquiries.' });
    const [owner, renter] = await Promise.all([
      userModels.subleaser.findById(listing.owner).select('Name').lean(),
      userModels.sublessee.findById(req.auth.id).select('Name').lean(),
    ]);
    if (!owner) return res.status(409).json({ error: 'The listing owner is no longer available for messages.' });
    try {
      conversation = await Conversation.findOneAndUpdate(key, { $setOnInsert: { ...key, listingTitle: listing.propertyName || listing.address, subleaserName: owner.Name, sublesseeName: renter.Name } }, { upsert: true, returnDocument: 'after', runValidators: true }).lean();
    } catch (err) {
      if (err.code !== 11000) throw err;
      conversation = await Conversation.findOne(key).lean();
    }
  }
  res.json(summary(conversation, req.auth, listing));
});

router.get('/', async (req, res) => {
  if (Object.keys(req.query).some((key) => key !== 'page') || (req.query.page !== undefined && !/^[1-9]\d{0,3}$/.test(req.query.page))) {
    return res.status(400).json({ error: 'Choose a valid conversation page.' });
  }
  const page = Number(req.query.page || 1), pageSize = 30;
  const filter = participant(req.auth);
  const [rows, total] = await Promise.all([
    Conversation.find(filter).sort({ lastActivityAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Conversation.countDocuments(filter),
  ]);
  const [listings, latest] = await Promise.all([
    Apartment.find({ _id: { $in: rows.map((row) => row.listingId) } }).select('address propertyName status').lean(),
    Message.aggregate([{ $match: { conversationId: { $in: rows.map((row) => row._id) } } }, { $sort: { createdAt: -1, _id: -1 } }, { $group: { _id: '$conversationId', message: { $first: '$$ROOT' } } }]),
  ]);
  const listingById = new Map(listings.map((row) => [String(row._id), row]));
  const latestById = new Map(latest.map((row) => [String(row._id), row.message]));
  res.json({ items: rows.map((row) => summary(row, req.auth, listingById.get(String(row.listingId)), latestById.get(String(row._id)))), total, page, totalPages: Math.ceil(total / pageSize) });
});

router.get('/:id/messages', async (req, res) => {
  const conversation = await ownConversation(req.params.id, req.auth);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  if (Object.keys(req.query).some((key) => key !== 'before')) return res.status(400).json({ error: 'Invalid message page.' });
  const filter = { conversationId: conversation._id };
  if (req.query.before !== undefined) {
    if (!mongoose.isObjectIdOrHexString(req.query.before)) return res.status(400).json({ error: 'Invalid message page.' });
    const cursor = await Message.findOne({ _id: req.query.before, conversationId: conversation._id }).lean();
    if (!cursor) return res.status(400).json({ error: 'Invalid message page.' });
    filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }];
  }
  const [messages, listing] = await Promise.all([
    Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(51).lean(),
    Apartment.findById(conversation.listingId).select('address propertyName status').lean(),
  ]);
  const hasMore = messages.length > 50;
  const items = messages.slice(0, 50).reverse().map((message) => presentMessage(message, req.auth));
  res.json({ conversation: summary(conversation, req.auth, listing), items, nextCursor: hasMore ? items[0]._id : null });
});

router.post('/:id/messages', async (req, res) => {
  const conversation = await ownConversation(req.params.id, req.auth);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
  const { body, clientMessageId } = req.body;
  if (typeof body !== 'string' || !body.trim() || body.trim().length > 2000) return res.status(400).json({ error: 'Write a message between 1 and 2,000 characters.' });
  if (typeof clientMessageId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientMessageId)) return res.status(400).json({ error: 'Invalid send attempt. Refresh and try again.' });
  const key = { conversationId: conversation._id, senderId: req.auth.id, senderRole: req.auth.role, clientMessageId };
  let message;
  try {
    message = await Message.findOneAndUpdate(key, { $setOnInsert: { ...key, body: body.trim() } }, { upsert: true, returnDocument: 'after', runValidators: true }).lean();
  } catch (err) {
    if (err.code !== 11000) throw err;
    message = await Message.findOne(key).lean();
  }
  if (message.body !== body.trim()) return res.status(409).json({ error: 'That send attempt already contains a different message.' });
  await Conversation.updateOne({ _id: conversation._id }, { $max: { lastActivityAt: message.createdAt } });
  res.status(201).json(presentMessage(message, req.auth));
});

// Handle failures here so the app's generic logger never prints private content.
router.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Send valid conversation details and a message of up to 2,000 characters.' });
  }
  res.status(503).json({ error: 'Messages are temporarily unavailable. Please try again.' });
});

module.exports = router;
