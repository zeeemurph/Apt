// Synthetic 1x1 PNG. Test/demo uploads never contact external storage.
const photoBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jz1sAAAAASUVORK5CYII=', 'base64');
const fixturePhoto = { url: `data:image/png;base64,${photoBytes.toString('base64')}`, publicId: 'fixture-photo' };
module.exports = { photoBytes, fixturePhoto };
