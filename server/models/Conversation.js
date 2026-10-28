const mongoose = require('mongoose');

const messagingDb = mongoose.connection.useDb('Messages', { useCache: true });
const conversationSchema = new mongoose.Schema({
  listingId: { type: mongoose.Schema.Types.ObjectId, required: true },
  listingTitle: { type: String, required: true },
  subleaserId: { type: mongoose.Schema.Types.ObjectId, required: true },
  sublesseeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  subleaserName: { type: String, required: true },
  sublesseeName: { type: String, required: true },
  lastActivityAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false });
conversationSchema.index({ listingId: 1, subleaserId: 1, sublesseeId: 1 }, { unique: true });
conversationSchema.index({ subleaserId: 1, lastActivityAt: -1, _id: -1 });
conversationSchema.index({ sublesseeId: 1, lastActivityAt: -1, _id: -1 });

const messageSchema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  senderRole: { type: String, enum: ['subleaser', 'sublessee'], required: true },
  body: { type: String, required: true, trim: true, maxlength: 2000 },
  clientMessageId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });
messageSchema.index({ conversationId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ conversationId: 1, senderId: 1, senderRole: 1, clientMessageId: 1 }, { unique: true });

module.exports = {
  Conversation: messagingDb.model('Conversation', conversationSchema),
  Message: messagingDb.model('Message', messageSchema),
};
