const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const requireAuth = require('../middleware/requireAuth');
const { Apartment } = require('../models/Apartment');
const { userModels } = require('../models/User');
const { formatSubleaseLength } = require('../utils/subleaseLength');
const { isPhotoUploadConfigured, uploadPhoto, deletePhotos } = require('../utils/photos');

const MAX_PHOTOS = 10;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS },
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});

class ListingError extends Error {}

const router = express.Router();
router.use(requireAuth);

function requireSubleaser(req, res, next) {
  if (req.auth.role !== 'subleaser') {
    return res.status(403).json({ error: 'Only subleasers can create or edit listings' });
  }
  next();
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The form sends the listing details as a JSON string in "data", next to the photo files
function parseListing(req) {
  const data = JSON.parse(req.body.data || '{}');
  const availableFrom = new Date(data.availableFrom);
  const availableUntil = new Date(data.availableUntil);

  if (isNaN(availableFrom) || isNaN(availableUntil)) {
    throw new ListingError('Choose both an "available starting" and an "available until" date');
  }
  if (availableUntil <= availableFrom) {
    throw new ListingError('"Available until" must be after "available starting"');
  }

  return {
    address: data.address,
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

router.get('/', async (req, res) => {
  const filter = { status: { $ne: 'taken' } };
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

  const apartment = new Apartment({ ...parseListing(req), owner: subleaser._id });
  await apartment.validate();
  apartment.photos = await uploadPhotos(req.files);
  await apartment.save();

  subleaser.properties.push(apartment._id);
  await subleaser.save();

  res.status(201).json(apartment);
});

router.put('/:id', requireSubleaser, upload.array('photos'), async (req, res) => {
  const apartment = mongoose.isValidObjectId(req.params.id)
    ? await Apartment.findById(req.params.id)
    : null;
  if (!apartment) {
    return res.status(404).json({ error: 'Listing not found' });
  }
  if (!apartment.owner.equals(req.auth.id)) {
    return res.status(403).json({ error: 'You can only edit your own listings' });
  }

  // keepPhotos lists the publicIds of existing photos to keep, in display order
  const keepIds = JSON.parse(req.body.keepPhotos || '[]');
  const keptPhotos = keepIds
    .map((id) => apartment.photos.find((photo) => photo.publicId === id))
    .filter(Boolean);
  if (keptPhotos.length + req.files.length > MAX_PHOTOS) {
    throw new ListingError(`A listing can have at most ${MAX_PHOTOS} photos`);
  }

  const removedPhotos = apartment.photos.filter((photo) => !keepIds.includes(photo.publicId));
  apartment.set(parseListing(req));
  await apartment.validate();
  apartment.photos = [...keptPhotos, ...(await uploadPhotos(req.files))];
  await apartment.save();
  await deletePhotos(removedPhotos);

  res.json(apartment);
});

router.use((err, req, res, next) => {
  if (err instanceof ListingError) {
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

module.exports = router;
