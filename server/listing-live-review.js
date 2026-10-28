// Loopback-only real-provider evaluation. Local by default; --shared-database
// is only for an explicitly authorized import into the configured team database.
// Unlike listing-demo.js, address results are never mocked or pre-approved.
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomBytes, randomUUID, createHash } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const sharedDatabase = process.argv.includes('--shared-database');
if (sharedDatabase) {
  const initial = dotenv.parse(require('node:fs').readFileSync(path.join(__dirname, '.env')));
  process.env.CLOUDINARY_URL = initial.CLOUDINARY_URL || '';
}
const { MongoMemoryServer } = require('mongodb-memory-server');
const { userModels } = require('./models/User');
const { createPropertiesRouter } = require('./routes/properties');
const { geocode } = require('./utils/geocoding');
const { resolveGeographicLocation, geographicPostingPolicy } = require('./utils/listingLocation');

const reviewRoot = path.join(__dirname, '.listing-review.local');
const strictPolicy = geographicPostingPolicy;
let database, server;
async function config() {
  return dotenv.parse(await fs.readFile(path.join(__dirname, '.env')));
}
async function close() {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop({ doCleanup: false });
}
async function main() {
  const addressVerificationEnabled = (await config()).ADDRESS_VERIFICATION_ENABLED === 'true';
  await fs.mkdir(path.join(reviewRoot, 'mongo'), { recursive: true });
  await fs.mkdir(path.join(reviewRoot, 'photos'), { recursive: true });
  const secretPath = path.join(reviewRoot, 'jwt-secret');
  try { process.env.JWT_SECRET = await fs.readFile(secretPath, 'utf8'); }
  catch { process.env.JWT_SECRET = randomBytes(32).toString('hex'); await fs.writeFile(secretPath, process.env.JWT_SECRET, { mode: 0o600 }); }
  if (sharedDatabase) {
    await mongoose.connect((await config()).MONGODB_URI, { autoIndex: false, autoCreate: false });
  } else {
    database = await MongoMemoryServer.create({
      instance: { dbPath: path.join(reviewRoot, 'mongo'), storageEngine: 'wiredTiger' },
      binary: { version: '8.2.6', downloadDir: path.join(__dirname, 'node_modules/.cache/mongodb-binaries') },
    });
    await mongoose.connect(database.getUri());
  }
  const accountPath = path.join(reviewRoot, sharedDatabase ? 'shared-review-auth.json' : 'local-review-auth.json');
  let account;
  try { account = JSON.parse(await fs.readFile(accountPath, 'utf8')); }
  catch {
    account = { userName: sharedDatabase ? `public-import-${randomBytes(6).toString('hex')}` : 'live-review', password: randomBytes(24).toString('base64url') };
    await fs.writeFile(accountPath, JSON.stringify(account), { mode: 0o600 });
  }
  if (!await userModels.subleaser.exists({ userName: account.userName })) {
    await userModels.subleaser.create({ Name: 'Public Listing Import Review', userName: account.userName, password: await bcrypt.hash(account.password, 10) });
  }
  const app = express();
  app.use('/api/conversations', require('./routes/conversations'));
  app.use(express.json());
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/review-photos', express.static(path.join(reviewRoot, 'photos')));
  app.use('/api/properties', createPropertiesRouter({
    addressVerificationEnabled,
    resolveLocation: async (address) => {
      // Reload only provider credentials per request so a locally added key takes effect.
      const env = await config();
      const result = await resolveGeographicLocation(address, {
        policy: strictPolicy,
        geocodeAddress: (input) => geocode(input, { apiKey: env.GEOAPIFY_API_KEY || '' }),
      });
      // Scores/status only: no raw addresses, provider URLs, keys or personal messages.
      const entry = {
        checkedAt: new Date().toISOString(), addressHash: createHash('sha256').update(address).digest('hex'),
        geocodingStatus: result.geocoding.status,
        candidates: result.geocoding.candidates.map((c) => ({ precision: c.precision, matchType: c.matchType, confidence: c.confidence, buildingConfidence: c.buildingConfidence })),
        postalStatus: result.postal.status, verificationStatus: result.verificationStatus,
        reason: result.reason, policyId: result.policyId, selectedCandidateIndex: result.selectedCandidateIndex,
      };
      await fs.appendFile(path.join(reviewRoot, 'checks.jsonl'), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
      return result;
    },
    ...(sharedDatabase ? {} : { uploadFiles: async (files) => Promise.all(files.map(async (file) => {
      const id = randomUUID();
      await fs.writeFile(path.join(reviewRoot, 'photos', id), file.buffer);
      return { url: `/review-photos/${id}`, publicId: id };
    })),
    removePhotos: async (photos) => Promise.all(photos.map((photo) => /^[a-f0-9-]{36}$/.test(photo.publicId)
      ? fs.unlink(path.join(reviewRoot, 'photos', photo.publicId)).catch(() => {}) : undefined)), }),
  }));
  const clientDist = path.join(__dirname, '../client/dist');
  app.use(express.static(clientDist, { index: false }));
  app.get('/{*path}', async (req, res) => {
    const html = await fs.readFile(path.join(clientDist, 'index.html'), 'utf8');
    const verificationLabel = addressVerificationEnabled
      ? 'Live Geoapify check · Building or amenity · Exact address components, both scores 1.0 · Postal deliverability not checked'
      : 'Address verification off · New addresses have no map pin';
    res.type('html').send(html.replace('<body>', `<body><aside style="padding:12px;background:#fff3cd;color:#432b00;text-align:center">${verificationLabel} · ${sharedDatabase ? 'TEAM DATABASE' : 'Persistent local database'}</aside>`));
  });
  app.use((err, req, res, next) => res.status(500).json({ error: 'Local live review request failed.' }));
  server = app.listen(5182, '127.0.0.1');
  await once(server, 'listening');
  console.log(`Live address review: http://127.0.0.1:5182/create. Database mode: ${sharedDatabase ? 'configured team database' : 'persistent local'}. Review credentials are saved only in the ignored local review folder.`);
}
process.once('SIGINT', () => close().then(() => process.exit(0)));
process.once('SIGTERM', () => close().then(() => process.exit(0)));
main().catch(async () => { console.error('Could not start local live review.'); await close(); process.exitCode = 1; });
