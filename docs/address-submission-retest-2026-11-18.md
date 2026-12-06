# Listing address submission retest — November 18, 2026

## Finding and change

The usability test submitted `123 Street Name Here`. A live diagnostic reproduced
the reported service-unavailable response: Geoapify did not respond within the
adapter's eight-second timeout. In the same diagnostic, the public address
`East Side Apartments 736 E Foster Ave, State College, PA 16802` returned HTTP 200,
one amenity `full_match`, and both confidence scores 1.0 in approximately 1.9 seconds.
This establishes a reproducible timeout on the placeholder and a working public
address at retest time; it does not establish the provider's state during the meeting.

The existing posting policy checked address components only **after** requesting
Geoapify. `resolveGeographicLocation` now uses that same component parser before
the request. Input outside the already-supported format
`[optional place name] number street [unit], city, ST ZIP` returns unresolved
evidence immediately. The form receives HTTP 422, `code: address_not_verified`,
`field: address`, and:

> Enter the full address in this format: street number and street, city, state ZIP code. Include the apartment or unit number if applicable.

This is a completeness check, not evidence that a complete address exists.
Complete inputs still require the existing strict geographic acceptance policy.
Actual provider failures still return 503; the timeout, acceptance thresholds,
candidate selection and independent combined geographic/postal module are unchanged.

## Module interface and consumers

`resolveGeographicLocation(address, { geocodeAddress?, policy? })` retains its
signature. An incomplete input now returns `reason: address_components_required`,
`geocoding: { status: not_requested, candidates: [], error: null }`, unresolved
map/verification status, null coordinates/distance/selected candidate, and postal
`not_checked`. The result still includes policy ID and assessment timestamp;
`not_requested` means no provider check occurred at that timestamp.

Consumers are the create/edit routes through `addressPublicationError` and the
live-review harness. The location schema accepts the explicit `not_requested`
state. Rejected inputs are never persisted, uploaded or linked to an owner.
The existing listing form displays the supplied error and highlights Address.
No client change or database migration is required.

## Verification

From `Apt/server/`, `npm run test:unit` passes **24 tests** and `npm test` passes
**63 tests**. Tests use synthetic provider fixtures and disposable MongoDB,
without loading credentials or accessing the shared database. New cases cover
missing address components, skipping the provider, the 422 format message,
corrected-input success, and rejected create/edit requests with unchanged storage
and no extra uploads. Existing ambiguity, coarse/weak matches, provider errors,
authentication, search and messaging cases remain passing.

A separate live retest on November 18 exercised the actual authenticated Express
POST/PUT routes with **live Geoapify**, a disposable local MongoDB, a synthetic
account and a local synthetic photo adapter:

| Input / operation | Result |
| --- | --- |
| POST `123 Street Name Here`, all other required fields/photo present | 422 with full-address instructions; zero provider calls, uploads, listings or owner links. |
| Correct the input to `East Side Apartments 736 E Foster Ave, State College, PA 16802` and POST | 201; one saved listing and owner link, resolved coordinates, `geographic_match`, postal `not_checked`. One full-match amenity, both scores 1.0. |
| PUT that listing with `123 Street Name Here` | 422; no additional provider call or upload; the saved document, including address and revision, remains identical. |
| POST `999999 East Calder Way, State College, PA 16801` | 422; live geographic result has insufficient precision; no additional listing or upload. |

The route retest made two live provider calls. Including the initial diagnostic,
four live requests were attempted (one timed out). No shared database writes or
Cloudinary uploads occurred. The disposable database was stopped and removed.
This is local route integration evidence; the browser form and broader deployed
application were not exercised in this retest.

The regular local server was restarted with the fix on `127.0.0.1:5183` using its
existing configuration. Read-only HTTP checks returned 200 for `/api/hello` and
`/create`. These health checks do not establish shared-data submission success.

For a manual local browser repeat, build the client and use the existing
`npm run dev:listing-live-review` harness described in the server README, without
`--shared-database`. Supply a valid photo and the remaining required fields;
try the placeholder, then replace it with the public passing address above.
That harness uses a persistent local review database and local photos. Routine
`npm test` must remain independent of live provider availability.

The public-address success is geographic-only. It does not establish postal/unit
deliverability, availability, occupancy, identity or permission to sublet. Other
valid addresses can still fail strict matching, be ambiguous or encounter a real
provider outage. The free-text field still requires the supported comma-separated
address format; accepting other formats is a separate contract change.

Provider request/response fields were checked against
[Geoapify's forward-geocoding documentation](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/)
on November 18, 2026.
