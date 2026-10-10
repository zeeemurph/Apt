// Read-only readiness check. Uses the raw driver to avoid model/index creation.
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const { MongoClient } = require('mongoose').mongo;
const { databaseReadiness } = require('./utils/databaseReadiness');

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('missing_configuration');
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    const report = await databaseReadiness(client.db('Properties').collection('Apartments'));
    console.log(JSON.stringify({ collection: 'Properties.Apartments', counts: report }, null, 2));
    console.log('Read-only counts. No data, indexes, or provider evidence were changed.');
    if (report.availableMalformed) {
      console.log('Available records have incompatible field shapes. Resolve these before shared-data rollout.');
      process.exitCode = 2;
    }
  } finally { await client.close(); }
}
main().catch(error => {
  // Driver messages can contain connection details; keep them out of logs.
  console.error(error.message === 'missing_configuration'
    ? 'MONGODB_URI is missing. Configure it in server/.env or the environment.'
    : 'Database check failed. Check connectivity, database read permissions and local configuration. Connection details were not logged.');
  process.exitCode = 1;
});
