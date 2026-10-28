// Local browser tests with the real app/routes and a disposable database.
// No .env, shared data, external uploads or live provider calls. Never use in production.
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Apartment } = require('./models/Apartment');
const { userModels } = require('./models/User');
const { createPropertiesRouter } = require('./routes/properties');
const { fixtureAddress, fixtureLocation } = require('./test-support/locationFixtures');

let database, server, owner;
let verificationAttempts = 0;
let photoSequence = 0;

async function close() {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
}

async function main() {
  delete process.env.CLOUDINARY_URL;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  database = await MongoMemoryServer.create({ binary: { version: '8.2.6', downloadDir: path.join(__dirname, 'node_modules/.cache/mongodb-binaries') } });
  await mongoose.connect(database.getUri());
  owner = await userModels.subleaser.create({
    Name: 'Synthetic Listing Reviewer', userName: 'listing-demo',
    password: await bcrypt.hash('local-demo-only', 10),
  });
  const app = express();
  app.use('/api/conversations', require('./routes/conversations'));
  app.use(express.json());
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  app.get('/api/demo/evidence', async (req, res) => res.json({
    savedListings: await Apartment.countDocuments(),
    ownerListingLinks: (await userModels.subleaser.findById(owner._id)).properties.length,
    verificationAttempts,
    providerMode: 'synthetic_responses',
  }));
  app.use('/api/properties', createPropertiesRouter({
    // This fixture demo intentionally exercises the enabled verification flow.
    addressVerificationEnabled: true,
    uploadFiles: async (files) => files.map((file) => ({
      url: `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
      publicId: `local-demo-photo-${++photoSequence}`,
    })),
    removePhotos: async () => {},
    resolveLocation: async (address) => {
      verificationAttempts++;
      const scenario = address === fixtureAddress ? 'verified'
        : address === 'Provider error synthetic address' ? 'provider_error' : 'no_match';
      return fixtureLocation(address, scenario);
    },
  }));
  app.use((err, req, res, next) => res.status(500).json({ error: 'Local review request failed' }));
  const clientDist = path.join(__dirname, '../client/dist');
  app.use(express.static(clientDist));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  server = app.listen(5181, '127.0.0.1');
  await once(server, 'listening');
  console.log('Disposable listing review: http://127.0.0.1:5181. Sign in with listing-demo / local-demo-only.');
  console.log('Only the documented synthetic address passes verification. Stop to discard all test data.');
}

process.once('SIGINT', () => close().then(() => process.exit(0)));
process.once('SIGTERM', () => close().then(() => process.exit(0)));
main().catch(async () => { console.error('Could not start disposable listing review.'); await close(); process.exitCode = 1; });
