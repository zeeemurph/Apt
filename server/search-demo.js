// Disposable, loopback-only demo. Never reads .env or a supplied MongoDB URI.
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Apartment } = require('./models/Apartment');
const { userModels } = require('./models/User');
const { campusDistance } = require('./utils/campusDistance');
const { createPropertiesRouter } = require('./routes/properties');

let database, server;
async function close() {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
}
async function main() {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, 'node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  const owner = await userModels.subleaser.create({ Name: 'Synthetic Demo Owner', userName: 'demo-owner', password: await bcrypt.hash(randomBytes(32).toString('hex'), 10) });
  await userModels.sublessee.create({ Name: 'Demo Viewer', userName: 'search-demo', password: await bcrypt.hash('local-demo-only', 10) });
  const { previewListings } = await import('../client/src/utils/searchPreview.js');
  for (const listing of previewListings) {
    await Apartment.create({
      ...listing, propertyName: `Demo · ${listing.name}`, owner: owner._id,
      leaseOwner: 'Synthetic Demo Owner', status: 'available',
      description: 'Synthetic test listing. Photos and locations are illustrative; this is not an advertised property.',
      location: {
        mapStatus: listing.mapStatus, verificationStatus: 'unresolved', reason: 'synthetic_demo',
        coordinates: listing.coordinates, distance: campusDistance(listing.coordinates),
      },
    });
  }
  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  // The review demo permits reads only; no uploads or live location providers.
  app.use('/api/properties', (req, res, next) => req.method === 'GET' ? next() : res.status(405).json({ error: 'This disposable demo is read-only.' }), createPropertiesRouter());
  app.use((error, req, res, next) => res.status(500).json({ error: 'Demo request failed' }));
  server = app.listen(5000, '127.0.0.1');
  await once(server, 'listening');
  console.log('Disposable search database ready at http://127.0.0.1:5000. Sign in as search-demo / local-demo-only. Stop to discard data.');
}
process.once('SIGINT', () => close().then(() => process.exit(0)));
process.once('SIGTERM', () => close().then(() => process.exit(0)));
main().catch(async error => { console.error('Demo failed:', error.message); await close(); process.exitCode = 1; });
