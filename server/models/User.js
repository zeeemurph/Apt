const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

// Users live in the "Users" database, separate from the default one in MONGODB_URI
const usersDb = mongoose.connection.useDb('Users', { useCache: true });

const Subleaser = usersDb.model('Subleaser', userSchema, 'Subleasers');
const Sublessee = usersDb.model('Sublessee', userSchema, 'Sublessees');

const userModels = { subleaser: Subleaser, sublessee: Sublessee };

module.exports = { userModels };
