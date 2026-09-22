const mongoose = require('mongoose');

// Apartments live in the "Properties" database. The fields aren't defined yet, so the
// schema accepts whatever is stored in each document.
const propertiesDb = mongoose.connection.useDb('Properties', { useCache: true });

const apartmentSchema = new mongoose.Schema({}, { strict: false, versionKey: false });

const Apartment = propertiesDb.model('Apartment', apartmentSchema, 'Apartments');

module.exports = { Apartment };
