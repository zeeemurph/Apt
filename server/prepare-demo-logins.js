// Run after listing-live-review.js. Only the loopback demo app is contacted.
// Credentials and the generated cheat sheet stay in the ignored review folder.
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomBytes } = require('node:crypto');

const base = 'http://127.0.0.1:5182';
const reviewRoot = path.join(__dirname, '.listing-review.local');
const prefix = process.argv.includes('--shared-database') ? 'shared' : 'local';

async function authenticate(action, data) {
  const response = await fetch(`${base}/api/auth/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data), signal: AbortSignal.timeout(15000),
  });
  return { status: response.status, body: await response.json() };
}

async function main() {
  // Verify the poster first, so the selected database mode must match the server.
  const poster = JSON.parse(await fs.readFile(path.join(reviewRoot, `${prefix}-review-auth.json`), 'utf8'));
  const ownerLogin = await authenticate('login', poster);
  if (ownerLogin.status !== 200 || ownerLogin.body.user.role !== 'subleaser') throw new Error('Poster login unavailable');

  const authPath = path.join(reviewRoot, `${prefix}-searcher-auth.json`);
  let searcher;
  try { searcher = JSON.parse(await fs.readFile(authPath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    searcher = { userName: `demo-searcher-${randomBytes(3).toString('hex')}`, password: randomBytes(15).toString('base64url') };
    await fs.writeFile(authPath, JSON.stringify(searcher), { mode: 0o600, flag: 'wx' });
  }
  let login = await authenticate('login', searcher);
  if (login.status === 401) {
    const signup = await authenticate('signup', { ...searcher, name: 'Demo Searcher', role: 'sublessee' });
    if (signup.status !== 201) throw new Error('Searcher setup failed');
    login = await authenticate('login', searcher);
  }
  if (login.status !== 200 || login.body.user.role !== 'sublessee') throw new Error('Searcher login unavailable');
  const headers = { Authorization: `Bearer ${login.body.token}` };
  const response = await fetch(`${base}/api/properties/search?pageSize=1`, { headers, signal: AbortSignal.timeout(15000) });
  const browse = await response.json();
  if (!response.ok || !Number.isInteger(browse.total)) throw new Error('Browse unavailable');
  const denied = await fetch(`${base}/api/properties`, { method: 'POST', headers, body: new FormData(), signal: AbortSignal.timeout(15000) });
  if (denied.status !== 403) throw new Error('Searcher role restriction failed');

  const inputs = JSON.parse(await fs.readFile(path.join(__dirname, '../docs/listing-demo-inputs-2026-10-22.json'), 'utf8'));
  const listing = inputs.passing;
  const photo = path.resolve(__dirname, '..', inputs.photoPath);
  await fs.access(photo);
  const text = `URL: ${base}\n\nPOSTER (Subleaser)\nUsername: ${poster.userName}\nPassword: ${poster.password}\n\nSEARCHER (Sublessee)\nUsername: ${searcher.userName}\nPassword: ${searcher.password}\n\nPASS address: ${listing.address}\nFAIL address: ${inputs.failing.address}\n\nUse for both:\nListing type: Private room\nBedrooms: ${listing.bedrooms}\nBathrooms: ${listing.bathrooms}\nMonthly rent: ${listing.pricePerMonth}\nStart: ${listing.availableFrom}\nEnd: ${listing.availableUntil}\nLease owner: ${listing.leaseOwner}\nDescription: Classroom demo; availability and permission to sublet unconfirmed.\nPhoto: ${photo}\n`;
  const sheet = path.join(reviewRoot, 'demo-cheatsheet.txt');
  await fs.writeFile(sheet, text, { mode: 0o600 });
  await fs.chmod(sheet, 0o600);
  console.log(`Both demo logins verified; searcher can browse ${browse.total} listings and cannot post. Private cheat sheet: ${sheet}`);
}

main().catch(() => {
  console.error('Could not prepare demo logins. Start the review server and use the matching database flag. Credentials were not printed.');
  process.exitCode = 1;
});
