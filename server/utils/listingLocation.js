const { geocode } = require('./geocoding');
const { verifyPostal } = require('./postalVerification');
const { campusDistance, validPoint } = require('./campusDistance');

const { geographicPostingPolicy, requestedComponents, assessGeographicLocation } = require('./geographicAcceptance');

function configuredPolicy(env = process.env) {
  const names = ['GEO_MIN_CONFIDENCE', 'GEO_MIN_BUILDING_CONFIDENCE'];
  if (!env.GEO_POLICY_ID || names.some((name) => !env[name]?.trim())) return null;
  const values = names.map((name) => Number(env[name]));
  if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) return null;
  return { id: env.GEO_POLICY_ID, minConfidence: values[0], minBuildingConfidence: values[1] };
}

function samePremise(candidate, postal) {
  // Conservative comparison: punctuation/case differences only. Abbreviations,
  // unit mismatches and substantive corrections require review, not guesswork.
  const normalize = (value) => String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return Boolean(candidate.addressLine1 && postal.primaryLine && candidate.postcode && postal.zipCode)
    && normalize(candidate.addressLine1) === normalize(postal.primaryLine)
    && candidate.postcode.slice(0, 5) === postal.zipCode.slice(0, 5);
}

function assessLocation(geocoding, postal, policy = null) {
  const result = { mapStatus: 'unresolved', reason: geocoding.status, verificationStatus: 'unresolved', coordinates: null, distance: null };
  if (geocoding.status !== 'single_candidate' || geocoding.candidates.length !== 1) return result;
  const candidate = geocoding.candidates[0];
  if (candidate.precision !== 'building' || !validPoint(candidate)) return { ...result, reason: 'insufficient_precision' };
  if (!policy) return { ...result, reason: 'acceptance_policy_required' };
  if (candidate.confidence == null || candidate.buildingConfidence == null
    || candidate.confidence < policy.minConfidence || candidate.buildingConfidence < policy.minBuildingConfidence) {
    return { ...result, reason: 'match_requires_review' };
  }
  if (postal.status === 'undeliverable' || postal.status === 'needs_review'
    || (postal.status === 'deliverable' && !samePremise(candidate, postal))) {
    return { ...result, reason: 'postal_conflict_or_correction', verificationStatus: 'needs_review' };
  }
  const coordinates = { latitude: candidate.latitude, longitude: candidate.longitude };
  return {
    mapStatus: 'resolved', reason: null, coordinates, distance: campusDistance(coordinates),
    verificationStatus: postal.status === 'deliverable' ? 'verified_existing' : 'unresolved',
  };
}

async function resolveListingLocation(address, { geocodeAddress = geocode, verifyAddress = verifyPostal, policy = configuredPolicy() } = {}) {
  const [geocoding, postal] = await Promise.all([geocodeAddress(address), verifyAddress(address)]);
  return { ...assessLocation(geocoding, postal, policy), geocoding, postal, policyId: policy?.id ?? null, checkedAt: new Date() };
}

async function resolveGeographicLocation(address, { geocodeAddress = geocode, policy = geographicPostingPolicy } = {}) {
  // The posting policy already requires these components. Check before making a
  // provider request so incomplete input cannot turn into a misleading outage.
  const geocoding = requestedComponents(address)
    ? await geocodeAddress(address)
    : { status: 'not_requested', candidates: [], error: null };
  const postal = { status: 'not_checked' };
  const assessment = assessGeographicLocation(address, geocoding, policy);
  return {
    ...assessment,
    verificationStatus: assessment.mapStatus === 'resolved' ? 'geographic_match' : assessment.verificationStatus,
    geocoding, postal, policyId: policy?.id ?? null, checkedAt: new Date(),
  };
}

module.exports = { configuredPolicy, samePremise, assessLocation, resolveListingLocation, resolveGeographicLocation, geographicPostingPolicy };
