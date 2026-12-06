// Approximate public Old Main reference from the existing geocoding experiment.
// This is distance to a point, not distance to campus boundary or a walking route.
const CAMPUS_REFERENCE = Object.freeze({ name: 'Old Main', latitude: 40.796, longitude: -77.863 });

function validPoint(point) {
  return point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90
    && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

function distanceInMiles(point, reference) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(reference.latitude - point.latitude);
  const dLon = radians(reference.longitude - point.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(point.latitude))
    * Math.cos(radians(reference.latitude)) * Math.sin(dLon / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function campusDistance(point, reference = CAMPUS_REFERENCE) {
  if (!validPoint(point) || !validPoint(reference)) return null;
  const miles = distanceInMiles(point, reference);
  return { miles, method: 'straight_line', reference: { ...reference } };
}

module.exports = { CAMPUS_REFERENCE, campusDistance, distanceInMiles, validPoint };
