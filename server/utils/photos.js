const cloudinary = require('cloudinary').v2;

function isPhotoUploadConfigured() {
  return Boolean(process.env.CLOUDINARY_URL);
}

function uploadPhoto(file) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: 'nittany-leasing' }, (err, result) => {
        if (err) return reject(err);
        resolve({ url: result.secure_url, publicId: result.public_id });
      })
      .end(file.buffer);
  });
}

// Removing a photo from Cloudinary is best-effort: a failure shouldn't block saving the listing
async function deletePhotos(photos) {
  await Promise.allSettled(photos.map((photo) => cloudinary.uploader.destroy(photo.publicId)));
}

module.exports = { isPhotoUploadConfigured, uploadPhoto, deletePhotos };
