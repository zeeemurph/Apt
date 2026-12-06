// Publication policy consumes normalized evidence, independently of provider parsing.
function addressPublicationError(location) {
  if (location?.verificationStatus === 'verified_existing'
    || (location?.verificationStatus === 'geographic_match' && location.mapStatus === 'resolved' && location.coordinates)) return null;

  const unavailable = !location || location.reason === 'acceptance_policy_required'
    || [location.geocoding?.status, location.postal?.status].some(
      (status) => ['not_configured', 'provider_error'].includes(status),
    );
  const setupMissing = location && (location.reason === 'acceptance_policy_required'
    || [location.geocoding?.status, location.postal?.status].includes('not_configured'));
  return {
    status: unavailable ? 503 : 422,
    code: unavailable ? 'address_verification_unavailable' : 'address_not_verified',
    field: 'address',
    message: location?.reason === 'address_components_required'
      ? 'Enter the full address in this format: street number and street, city, state ZIP code. Include the apartment or unit number if applicable.'
      : setupMissing
      ? "Address couldn't be verified because the site's verification setup is incomplete. Please contact the site administrator."
      : unavailable
      ? "Address couldn't be verified because the verification service is currently unavailable. Please try again later."
      : "Address couldn't be verified. Check the full address, including any apartment or unit number, and try again.",
  };
}

module.exports = { addressPublicationError };
