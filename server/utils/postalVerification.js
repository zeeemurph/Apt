const DELIVERABILITY = [
  'deliverable', 'deliverable_unnecessary_unit', 'deliverable_incorrect_unit',
  'deliverable_missing_unit', 'undeliverable',
];

function parsePostal(payload) {
  if (!DELIVERABILITY.includes(payload?.deliverability)) throw new Error('Invalid postal response');
  const text = (value) => typeof value === 'string' ? value : '';
  if (!text(payload.primary_line) || !text(payload.components?.zip_code)) {
    // Undeliverable responses may legitimately have no standardized address.
    if (payload.deliverability !== 'undeliverable') throw new Error('Missing postal components');
  }
  return {
    status: payload.deliverability === 'deliverable' ? 'deliverable'
      : payload.deliverability === 'undeliverable' ? 'undeliverable' : 'needs_review',
    deliverability: payload.deliverability,
    primaryLine: text(payload.primary_line),
    secondaryLine: text(payload.secondary_line),
    lastLine: text(payload.last_line),
    zipCode: text(payload.components?.zip_code),
    error: null,
  };
}

async function verifyPostal(address, { apiKey = process.env.LOB_LIVE_API_KEY, fetchImpl = fetch } = {}) {
  if (typeof address !== 'string' || !address.trim()) throw new TypeError('Address is required');
  if (!apiKey) return { status: 'not_configured', error: null };
  // Lob test keys do not establish deliverability of real addresses.
  if (!apiKey.startsWith('live_')) return { status: 'not_configured', error: 'live_key_required' };
  try {
    const response = await fetchImpl('https://api.lob.com/v1/us_verifications', {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: address.trim() }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { status: 'provider_error', error: `http_${response.status}` };
    return parsePostal(await response.json());
  } catch {
    return { status: 'provider_error', error: 'unavailable_or_invalid_response' };
  }
}

module.exports = { verifyPostal, parsePostal };
