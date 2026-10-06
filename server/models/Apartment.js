const mongoose = require('mongoose');

const UTILITIES = ['electricity', 'water', 'gas/heat', 'internet', 'trash', 'sewer'];

const apartmentSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, trim: true },
    bedrooms: { type: Number, required: true, min: 0 },
    bathrooms: { type: Number, required: true, min: 0 },
    pricePerMonth: { type: Number, required: true, min: 0 },
    leaseOwner: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    managementCompany: { type: String, trim: true, default: '' },
    // Calculated from availableFrom and availableUntil, e.g. "3 months, 2 weeks"
    subleaseLength: { type: String, default: '' },
    availableFrom: { type: Date, required: true },
    availableUntil: { type: Date, required: true },
    utilities: { type: [{ type: String, enum: UTILITIES }], default: [] },
    parking: { type: Boolean, default: false },
    listingType: { type: String, enum: ['entire', 'room'], default: 'entire' },
    roommates: { type: Number, min: 0, default: 0 },
    furnished: { type: String, enum: ['yes', 'no', 'partially'], default: 'no' },
    petsAllowed: { type: Boolean, default: false },
    laundry: { type: String, enum: ['in-unit', 'in-building', 'none'], default: 'none' },
    securityDeposit: { type: Number, min: 0, default: null },
    status: { type: String, enum: ['available', 'taken'], default: 'available' },
    photos: {
      type: [{ _id: false, url: String, publicId: String }],
      default: [],
    },
    // Filled in later by the maps API
    coordinates: { type: mongoose.Schema.Types.Mixed, default: null },
    distanceFromCampus: { type: Number, default: null },
    // The subleaser who posted the listing
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Subleaser', required: true },
  },
  { timestamps: true, versionKey: false }
);

// Apartments live in the "Properties" database
const propertiesDb = mongoose.connection.useDb('Properties', { useCache: true });

const Apartment = propertiesDb.model('Apartment', apartmentSchema, 'Apartments');

module.exports = { Apartment, UTILITIES };
