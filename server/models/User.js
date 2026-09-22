const mongoose = require('mongoose');

// Field names match the existing documents in the Users database
const userFields = {
  Name: { type: String, required: true, trim: true },
  userName: { type: String, required: true, trim: true },
  password: { type: String, required: true, select: false },
};

// Subleasers also keep a list of their properties: the ids of their documents in the
// Apartments collection. New subleasers start with an empty list.
const subleaserSchema = new mongoose.Schema(
  {
    ...userFields,
    properties: { type: [mongoose.Schema.Types.ObjectId], ref: 'Apartment', default: [] },
  },
  { versionKey: false }
);
const sublesseeSchema = new mongoose.Schema(userFields, { versionKey: false });

// Users live in the "Users" database, separate from the default one in MONGODB_URI
const usersDb = mongoose.connection.useDb('Users', { useCache: true });

const Subleaser = usersDb.model('Subleaser', subleaserSchema, 'Subleasers');
const Sublessee = usersDb.model('Sublessee', sublesseeSchema, 'Sublessees');

const userModels = { subleaser: Subleaser, sublessee: Sublessee };

module.exports = { userModels };
