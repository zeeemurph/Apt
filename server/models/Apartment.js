const mongoose = require('mongoose');

// Older listings may still carry the combined gas/heat value.
const UTILITIES = ['electricity', 'water', 'gas', 'heat', 'internet', 'trash', 'sewer', 'hot-water', 'cable-tv', 'gas/heat'];
const PROPERTY_TYPES = ['apartment', 'house', 'townhouse', 'condo', 'other'];
const pointSchema = new mongoose.Schema({
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
}, { _id: false });
const candidateSchema = new mongoose.Schema({
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  formattedAddress: String, addressLine1: String, postcode: String,
  houseNumber: String, street: String, city: String, stateCode: String, countryCode: String,
  precision: String, matchType: String,
  confidence: { type: Number, min: 0, max: 1 },
  buildingConfidence: { type: Number, min: 0, max: 1 },
}, { _id: false });
const locationSchema = new mongoose.Schema({
  mapStatus: { type: String, enum: ['resolved', 'unresolved'], required: true },
  reason: String,
  verificationStatus: { type: String, enum: ['geographic_match', 'verified_existing', 'unresolved', 'needs_review'], required: true },
  coordinates: { type: pointSchema, default: null },
  distance: {
    type: new mongoose.Schema({
      miles: { type: Number, min: 0, required: true },
      method: { type: String, enum: ['straight_line'], required: true },
      reference: { name: String, latitude: Number, longitude: Number },
    }, { _id: false }),
    default: null,
  },
  geocoding: {
    status: { type: String, enum: ['single_candidate', 'multiple_candidates', 'no_match', 'provider_error', 'not_configured', 'not_requested'] },
    candidates: { type: [candidateSchema], default: [] },
    error: String,
  },
  postal: {
    status: { type: String, enum: ['not_checked', 'deliverable', 'undeliverable', 'needs_review', 'provider_error', 'not_configured'] },
    deliverability: String, primaryLine: String, secondaryLine: String, lastLine: String, zipCode: String, error: String,
  },
  policyId: String,
  selectedCandidateIndex: { type: Number, min: 0, default: null },
  checkedAt: Date,
}, { _id: false });

const apartmentSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, trim: true },
    propertyName: { type: String, trim: true, maxlength: 120, default: '' },
    propertyType: { type: String, enum: PROPERTY_TYPES, default: null },
    bedrooms: { type: Number, required: true, min: 0 },
    bathrooms: { type: Number, required: true, min: 0 },
    pricePerMonth: { type: Number, required: true, min: 0 },
    leaseOwner: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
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
    // Legacy placeholders retained for compatibility; search never trusts these.
    coordinates: { type: mongoose.Schema.Types.Mixed, default: null },
    distanceFromCampus: { type: Number, default: null },
    // Server-owned evidence and derived location. Never accepted from a form.
    location: { type: locationSchema, default: null, select: false },
    // Atomic edit guard, including when two updates share the same millisecond.
    revision: { type: Number, default: 0, select: false },
    // The subleaser who posted the listing
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Subleaser', required: true },
  },
  { timestamps: true, versionKey: false }
);

// Apartments live in the "Properties" database
const propertiesDb = mongoose.connection.useDb('Properties', { useCache: true });

const Apartment = propertiesDb.model('Apartment', apartmentSchema, 'Apartments');

module.exports = { Apartment, UTILITIES, PROPERTY_TYPES };
