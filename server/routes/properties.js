const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const requireAuth = require('../middleware/requireAuth');
const { Apartment } = require('../models/Apartment');
const { userModels } = require('../models/User');
const { formatSubleaseLength } = require('../utils/subleaseLength');
const { isPhotoUploadConfigured, uploadPhoto, deletePhotos } = require('../utils/photos');
const { resolveGeographicLocation } = require('../utils/listingLocation');
const { addressPublicationError } = require('../utils/listingPublication');
const { SearchError, searchProperties, filterOptions } = require('../utils/propertySearch');

const MAX_PHOTOS = 10;
const MAX_ROOM_COUNT = 10;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS },
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});

class ListingError extends Error {
  constructor(message, { status = 400, code, field } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

function requireVerifiedAddress(location) {
  const error = addressPublicationError(location);
  if (error) throw new ListingError(error.message, error);
}

function requirePhotos(count) {
  if (count === 0) throw new ListingError('Please add at least one photo.', { code: 'photos_required', field: 'photos' });
}

function requireSubleaser(req, res, next) {
  if (req.auth.role !== 'subleaser') {
    return res.status(403).json({ error: 'Only subleasers can create, edit or delete listings' });
  }
  next();
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The form sends the listing details as a JSON string in "data", next to the photo files
function parseListing(req, { addressVerificationEnabled = false } = {}) {
  const data = JSON.parse(req.body.data || '{}');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ListingError('Invalid listing details');
  // Reject blank numbers before Mongoose can cast whitespace to zero.
  for (const [field, label] of Object.entries({
    address: 'an address', bedrooms: 'the number of bedrooms', bathrooms: 'the number of bathrooms',
    pricePerMonth: 'the monthly price', leaseOwner: 'the current lease owner',
    availableFrom: 'an available starting date', availableUntil: 'an available until date',
    description: 'a description',
  })) {
    if (data[field] == null || (typeof data[field] === 'string' && !data[field].trim())) {
      throw new ListingError(`Enter ${label}`);
    }
  }
  if (typeof data.address !== 'string' || !data.address.trim() || data.address.length > 250) throw new ListingError('Enter an address of up to 250 characters');
  if (addressVerificationEnabled && data.countryCode !== undefined && data.countryCode !== 'US') {
    throw new ListingError('Address verification is available for United States addresses only.', {
      status: 422, code: 'address_country_unsupported', field: 'countryCode',
    });
  }
  if (typeof data.description !== 'string') throw new ListingError('Enter a description');
  if (data.propertyName !== undefined && (typeof data.propertyName !== 'string' || data.propertyName.length > 120)) throw new ListingError('Property name must be at most 120 characters');
  if (typeof data.availableFrom !== 'string' || typeof data.availableUntil !== 'string') throw new ListingError('Choose both availability dates');
  const availableFrom = new Date(data.availableFrom);
  const availableUntil = new Date(data.availableUntil);

  if (isNaN(availableFrom) || isNaN(availableUntil)) {
    throw new ListingError('Choose both an "available starting" and an "available until" date');
  }
  if (availableUntil <= availableFrom) {
    throw new ListingError('"Available until" must be after "available starting"');
  }

  return {
    address: data.address.trim(),
    ...(data.propertyName !== undefined && { propertyName: data.propertyName }),
    ...(data.propertyType !== undefined && { propertyType: data.propertyType }),
    bedrooms: data.bedrooms,
    bathrooms: data.bathrooms,
    pricePerMonth: data.pricePerMonth,
    leaseOwner: data.leaseOwner,
    description: data.description,
    managementCompany: data.managementCompany,
    availableFrom,
    availableUntil,
    subleaseLength: formatSubleaseLength(availableFrom, availableUntil),
    utilities: data.utilities,
    parking: Boolean(data.parking),
    listingType: data.listingType,
    roommates: data.listingType === 'room' ? data.roommates : 0,
    furnished: data.furnished,
    petsAllowed: Boolean(data.petsAllowed),
    laundry: data.laundry,
    securityDeposit: data.securityDeposit === '' ? null : data.securityDeposit,
    status: data.status,
  };
}


async function uploadPhotos(files) {
  if (files.length === 0) return [];
  if (!isPhotoUploadConfigured()) {
    throw new ListingError('Photo uploads are not set up yet. Add CLOUDINARY_URL to server/.env');
  }
  return Promise.all(files.map(uploadPhoto));
}

function createPropertiesRouter({
  resolveLocation = resolveGeographicLocation,
  uploadFiles = uploadPhotos,
  removePhotos = deletePhotos,
  addressVerificationEnabled = process.env.ADDRESS_VERIFICATION_ENABLED === 'true',
} = {}) {
  const router = express.Router();
  router.use(requireAuth);

  // Separate contracts keep the existing Browse/Profile consumers working unchanged.
  router.get('/search', async (req, res) => {
    res.json(await searchProperties(req.query));
  });

  router.get('/filters', async (req, res) => {
    if (Object.keys(req.query).length) throw new SearchError('Filters describe all available listings and take no parameters');
    res.json(await filterOptions());
  });

  router.get('/', async (req, res) => {
    const filter = { status: { $ne: 'taken' } };
    if (req.query.q !== undefined && (typeof req.query.q !== 'string' || req.query.q.length > 250)) throw new SearchError('Invalid search text');
    const q = (req.query.q || '').trim();
    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ address: pattern }, { description: pattern }, { managementCompany: pattern }];
    }
    res.json(await Apartment.find(filter).sort({ createdAt: -1 }));
  });

  router.get('/:id', async (req, res) => {
    const apartment = mongoose.isValidObjectId(req.params.id)
      ? await Apartment.findById(req.params.id)
      : null;
    if (!apartment) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    res.json(apartment);
  });

  router.post('/', requireSubleaser, upload.array('photos'), async (req, res) => {
    const subleaser = await userModels.subleaser.findById(req.auth.id);
    if (!subleaser) {
      return res.status(403).json({ error: 'Only subleasers can create listings' });
    }

    const apartment = new Apartment({ ...parseListing(req, { addressVerificationEnabled }), owner: subleaser._id });
    await apartment.validate();
    for (const field of ['bedrooms', 'bathrooms']) {
      if (apartment[field] > MAX_ROOM_COUNT) {
        throw new ListingError(`Enter no more than ${MAX_ROOM_COUNT} ${field}.`, { field });
      }
    }
    requirePhotos(req.files.length);
    if (addressVerificationEnabled) {
      apartment.location = await resolveLocation(apartment.address);
      requireVerifiedAddress(apartment.location);
    }
    apartment.photos = await uploadFiles(req.files);
    await apartment.save();

    subleaser.properties.push(apartment._id);
    await subleaser.save();

    const result = apartment.toObject();
    delete result.location;
    delete result.revision;
    res.status(201).json(result);
  });

  router.put('/:id', requireSubleaser, upload.array('photos'), async (req, res) => {
    const apartment = mongoose.isValidObjectId(req.params.id)
      ? await Apartment.findById(req.params.id).select('+location +revision')
      : null;
    if (!apartment) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    if (!apartment.owner.equals(req.auth.id)) {
      return res.status(403).json({ error: 'You can only edit your own listings' });
    }

    // keepPhotos lists the publicIds of existing photos to keep, in display order
    const keepIds = JSON.parse(req.body.keepPhotos || '[]');
    if (!Array.isArray(keepIds) || keepIds.some((id) => typeof id !== 'string') || new Set(keepIds).size !== keepIds.length) throw new ListingError('Invalid kept photos');
    const keptPhotos = keepIds
      .map((id) => apartment.photos.find((photo) => photo.publicId === id))
      .filter(Boolean);
    if (keptPhotos.length + req.files.length > MAX_PHOTOS) {
      throw new ListingError(`A listing can have at most ${MAX_PHOTOS} photos`);
    }

    const removedPhotos = apartment.photos.filter((photo) => !keepIds.includes(photo.publicId));
    const changes = parseListing(req);
    requirePhotos(keptPhotos.length + req.files.length);
    const previousRevision = apartment.revision ?? 0;
    const addressChanged = changes.address !== apartment.address;
    apartment.set(changes);
    await apartment.validate();
    // Optional explicit retry lets a caller recheck after configuring providers or policy.
    if (req.body.recheckLocation !== undefined && !['true', 'false'].includes(req.body.recheckLocation)) throw new ListingError('Invalid location recheck');
    let location = apartment.location;
    if (addressVerificationEnabled && (addressChanged || addressPublicationError(apartment.location) || req.body.recheckLocation === 'true')) {
      location = await resolveLocation(apartment.address);
      changes.location = location;
    } else if (addressChanged) {
      // Verification is off: the old address's evidence cannot describe the new one.
      changes.location = null;
    }
    if (addressChanged || changes.location !== undefined) {
      // Never leave old placeholder values attached to a new address.
      changes.coordinates = null;
      changes.distanceFromCampus = null;
    }
    if (addressVerificationEnabled) requireVerifiedAddress(location);
    const addedPhotos = await uploadFiles(req.files);
    changes.photos = [...keptPhotos, ...addedPhotos];
    const updated = await Apartment.findOneAndUpdate(
      { _id: apartment._id, ...(previousRevision === 0
        ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
        : { revision: previousRevision }) },
      { $set: changes, $inc: { revision: 1 } }, { returnDocument: 'after', runValidators: true },
    );
    if (!updated) {
      await removePhotos(addedPhotos);
      return res.status(409).json({ error: 'This listing changed while you were editing. Reload and try again.' });
    }
    await removePhotos(removedPhotos);

    res.json(updated);
  });

  router.delete('/:id', requireSubleaser, async (req, res) => {
    const apartment = mongoose.isValidObjectId(req.params.id)
      ? await Apartment.findById(req.params.id)
      : null;
    if (!apartment) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    if (!apartment.owner.equals(req.auth.id)) {
      return res.status(403).json({ error: 'You can only delete your own listings' });
    }

    // Return the latest photos atomically, including any edit that finished first.
    const deleted = await Apartment.findOneAndDelete({ _id: apartment._id, owner: req.auth.id });
    if (!deleted) return res.status(404).json({ error: 'Listing not found' });
    await userModels.subleaser.updateOne(
      { _id: req.auth.id }, { $pull: { properties: deleted._id } },
    );
    await removePhotos(deleted.photos);
    res.json({ deleted: true });
  });

  router.use((err, req, res, next) => {
    if (err instanceof ListingError) {
      return res.status(err.status).json({ error: err.message, code: err.code, field: err.field });
    }
    if (err instanceof SearchError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const fields = Object.keys(err.errors).join(', ');
      return res.status(400).json({ error: `Please check these fields: ${fields}` });
    }
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Each photo must be 5 MB or smaller'
          : `You can upload at most ${MAX_PHOTOS} photos`;
      return res.status(400).json({ error: message });
    }
    if (err instanceof SyntaxError) {
      return res.status(400).json({ error: 'The listing details were not sent correctly' });
    }
    next(err);
  });

  return router;
}

module.exports = createPropertiesRouter();
module.exports.createPropertiesRouter = createPropertiesRouter;
