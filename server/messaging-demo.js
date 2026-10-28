// Disposable local browser review. No .env, shared data or external services.
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Apartment } = require('./models/Apartment');
const { userModels } = require('./models/User');
const { Conversation, Message } = require('./models/Conversation');
const { createPropertiesRouter } = require('./routes/properties');

let database, server;
async function close() {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
}
async function main() {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, 'node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  await Promise.all([Conversation.init(), Message.init()]);
  const password = await bcrypt.hash('local-demo-only', 10);
  const renter = await userModels.sublessee.create({ Name: 'Taylor Reed (demo)', userName: 'chat-renter', password });
  await userModels.sublessee.create({ Name: 'New Renter (demo)', userName: 'chat-new', password });
  const owners = await userModels.subleaser.create([
    { Name: 'Casey Morgan (demo)', userName: 'chat-owner', password },
    { Name: 'Jordan Ellis (demo)', userName: 'chat-owner-2', password },
  ]);
  const listings = [];
  for (const [index, title] of ['Maple Court · Demo sublet', 'Parkside · Demo sublet', 'Oak Terrace · Demo sublet'].entries()) {
    const owner = owners[index === 1 ? 1 : 0];
    const listing = await Apartment.create({
      propertyName: title, address: `${100 + index * 100} Synthetic Street, Example City, PA 00000`,
      owner: owner._id, leaseOwner: 'Synthetic demo owner', bedrooms: 2, bathrooms: 1,
      pricePerMonth: 800 + index * 75, availableFrom: '2027-01-01', availableUntil: '2027-08-01',
      description: 'Synthetic local messaging review. Not an advertised rental. Photo is illustrative.',
      photos: [{ url: '/demo-assets/east-side.jpg', publicId: `local-demo-${index}` }],
    });
    listings.push(listing);
    const conversation = await Conversation.create({ listingId: listing._id, listingTitle: title, subleaserId: owner._id, sublesseeId: renter._id, subleaserName: owner.Name, sublesseeName: renter.Name });
    const texts = index === 0 ? [
      'Hi! I’m looking for a place for the spring semester. Is your sublet still available?',
      'Hi Taylor! Yes, it is. The room is available from January through July.',
      'That sounds great. Are utilities included in the monthly rent?',
      'Water and internet are included. Happy to answer any other questions about the space!',
    ] : index === 1 ? ['Hi! Is there parking near the apartment?', 'Yes, there is a parking space. We can talk through the details here.']
      : ['Hello! I’d love to learn more about this sublet.', 'Of course! What would you like to know?'];
    for (const [number, body] of texts.entries()) {
      const createdAt = new Date(Date.now() - (20 - index * 3 - number) * 60000);
      const mine = number % 2 === 0;
      await Message.create({ conversationId: conversation._id, senderId: mine ? renter._id : owner._id, senderRole: mine ? 'sublessee' : 'subleaser', body, clientMessageId: randomUUID(), createdAt });
      conversation.lastActivityAt = createdAt;
    }
    await conversation.save();
  }
  const app = express();
  app.use('/api/conversations', require('./routes/conversations'));
  app.use(express.json({ limit: '16kb' }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/api/properties', (req, res, next) => req.method === 'GET' ? next() : res.status(405).json({ error: 'Listing changes are disabled in this messaging demo.' }), createPropertiesRouter());
  app.use('/demo-assets', express.static(path.join(__dirname, '../docs/demo-assets')));
  const dist = path.join(__dirname, '../client/dist');
  app.use(express.static(dist, { index: false }));
  app.get('/{*path}', async (req, res) => {
    const html = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
    res.type('html').send(html.replace('<body>', '<body><aside style="padding:8px 16px;background:#edf3fa;color:#264660;text-align:center;font-size:12px">Messaging demo · Synthetic accounts and conversations · Local disposable database</aside>'));
  });
  app.use((err, req, res, next) => res.status(503).json({ error: 'Local messaging demo unavailable.' }));
  server = app.listen(5183, '127.0.0.1');
  await once(server, 'listening');
  console.log('Messaging review: http://127.0.0.1:5183/messages');
  console.log('Synthetic logins: chat-renter, chat-owner, chat-owner-2, chat-new. All use local-demo-only.');
  console.log(`Listing popup: http://127.0.0.1:5183/properties/${listings[0]._id}`);
}
process.once('SIGINT', () => close().then(() => process.exit(0)));
process.once('SIGTERM', () => close().then(() => process.exit(0)));
main().catch(async () => { console.error('Could not start local messaging review.'); await close(); process.exitCode = 1; });
