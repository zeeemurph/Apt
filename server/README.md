# Search backend

The independent [listing messaging module](../docs/messaging.md) now mounts
`/api/conversations` and stores participant-scoped conversations/messages in the
`Messages` database. Its handoff documents endpoints, required database access,
the disposable `npm run dev:messaging-demo` review, 60 passing backend tests and
local browser evidence. Existing listing and location contracts are unchanged.

Backend stage of the search-results feature, October 10, 2026. The approved React search page now consumes the new endpoints on `/browse`.
The development-only `/search-preview` remains fixture-backed.

## Setup and verification

### Geographic posting retest (December 1, 2026)

The relaxed posting policy passed **10 of 10** published addresses as written,
up from **3 of 10** with the October policy. The retest used the client's address
formatter, the authenticated listing POST route, live Geoapify and disposable
MongoDB with a local photo adapter. All 10 saved with a resolved map point and
`postal.status: not_checked`. A fabricated street number was rejected because
Geoapify returned zero building confidence. A missing city was rejected before
the provider call. Neither control uploaded a photo or created a listing.

| Published input | Prior result | Retest | Match evidence |
| --- | --- | --- | --- |
| 532 E College Ave, State College, PA 16801 | Blocked | Saved | Amenity, `inner_part`. [The Rise](https://risestatecollege.com/contact) |
| 350 Squirrel Drive, State College, PA 16801 | Saved | Saved | Building, `full_match`. [Aspen](https://www.aspenstatecollege.com/contact/) |
| 330 W College Ave, State College, PA 16801 | Blocked | Saved | Two same-address amenities about 6 m apart. [Yugo Echelon](https://yugo.com/en-us/global/united-states-of-america/state-college-pa/echelon) |
| 501 Vairo Blvd, State College, PA 16803 | Saved | Saved | Building, `full_match`. [The Pointe](https://www.pointestatecollege.com/contact/) |
| 348 Blue Course Drive, State College, PA 16803 | Blocked | Saved | Two same-address amenities about 8 m apart. [Alight](https://alight-statecollege.com/wp-content/uploads/sites/17/2024/09/2025-26-Sample-Housing-Agreement-Alight-State-College-Clean-Version.pdf#page=1) |
| 736 E Foster Avenue, State College, PA 16801 | Blocked | Saved | Amenity with provider ZIP 16802. [East Side](https://www.gnrealty.com/east-side-apartments) |
| 418 Westerly Pkwy, State College, PA 16801 | Saved | Saved | Building, `full_match`. [The Retreat](https://www.retreatwesterly.com/) |
| 459 Bigler Road, University Park, PA 16802 | Blocked | Saved | Building with provider city State College. [Penn State](https://liveon.psu.edu/university-park/mail-services) |
| 138 Bluestar Way, University Park, PA 16802 | Blocked | Saved | Building with provider city State College. [Penn State](https://liveon.psu.edu/university-park/mail-services) |
| 236 Duff Drive, University Park, PA 16802 | Blocked | Saved | Building with provider city State College. [Penn State](https://liveon.psu.edu/university-park/mail-services) |

All 69 server tests and the client build passed. The fixture-based listing demo
also passed sign-in, posting and readback with one saved listing and zero live
provider calls. The retest used local data only. The shared deployment, Cloudinary
and postal deliverability were outside its scope.

For a live demo, start the local [live-review server](#poster-and-searcher-demo-logins)
and use Aspen's address above. For a demo insulated from a Geoapify outage, start
the [fixture-based listing demo](#listing-validation-browser-demo) ahead of time
with MongoDB's test binary already available. Use `100 Synthetic Street`,
`Example City`, `PA`, `00000` and `United States`. The fixture demo uses synthetic
results and disposable local storage.

### Incomplete listing address fix (November 18, 2026)

The [submission retest handoff](../docs/address-submission-retest-2026-11-18.md)
records a reproduced Geoapify timeout on the usability test's placeholder,
successful live submission of a public address through disposable local routes,
and the fix: check the existing required address format before calling Geoapify.
Incomplete addresses now return 422 with full-address instructions and
`geocoding.status: not_requested`; actual provider failures still return 503.
All 63 backend tests pass. The handoff distinguishes local route evidence from
browser/deployed-app verification and documents the result/consumer change.

### Address gate reactivated locally (October 28, 2026)

The ignored `server/.env` now sets `ADDRESS_VERIFICATION_ENABLED=true`.
The previous `false` setting bypassed address checks; no acceptance-policy or
provider-parser change was needed. The router still requires an explicit `true`
setting (unset/false disables checks), including on other machines. Restart the
server after changing this setting. Credentials remain in the ignored file.

Verified through Chrome computer use against `npm run dev:listing-live-review`
at `http://127.0.0.1:5182`, using live Geoapify, a persistent **local** MongoDB,
and local photo storage on October 28:

| Operation | Result |
| --- | --- |
| Post `999999999 Zzzqxv Nonexistent Road, State College, PA 16801`, with every required field and photo | Rejected; city-level candidates, insufficient precision. Error shown beside submit; inputs/photo retained. |
| Retry with `East Side Apartments 736 E Foster Ave, State College, PA 16802` | Saved and navigated to detail page with photo. One amenity `full_match`, both scores 1.0. |
| Edit that listing to `999999 East Calder Way, State College, PA 16801` | Rejected; street-level candidate, no building confidence. Reloading detail retained the original address. |

A read-only local database audit found exactly one listing and one owner link for
the fresh review account, `revision: 0`, `geographic_match`, resolved map status,
and postal `not_checked`. Neither rejection produced a saved listing/change.
The old local review account's saved credentials did not match its stored password;
a fresh isolated review account was created, preserving the old account and backing
up its local credential file. No shared database or Cloudinary writes were made.

Module evidence: all **50 backend tests pass**, including configuration toggling,
rechecking unchecked listings, forged evidence, ambiguity, missing setup/provider
failure, pre-upload rejection and edit protection. Client production build passes.
Tests initially hit sandbox port restrictions and passed after rerunning with local
server permissions. Routine tests use fixtures; the three browser address checks
above used the real provider. Provider failures were covered deterministically,
not induced against the live service. Current response/confidence fields were
checked against [Geoapify's documentation](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/).
This is local integration evidence, not deployed/shared-app verification. Postal
deliverability, unit existence and permission to sublet remain unchecked.

Verification here used Node 26.6.0. From `server/`:

```sh
npm ci
npm run test:unit
npm test
```

Unit tests use Node's built-in runner. Integration tests start a disposable local
MongoDB 8.2.6 with `mongodb-memory-server`, then exercise the actual Express routes,
authentication, Mongoose models, queries and provider adapters. The first run
downloads MongoDB into ignored `server/node_modules/.cache/mongodb-binaries`.
It requires network access for that download and permission to start local ports.
Tests never load `.env`, connect to the team database, or call live providers.
Synthetic fixtures are inside the tests; these are not the later scenario seed tool.

To run the app, copy `.env.example` to `.env`, supply the existing MongoDB/JWT
configuration, and run `npm run dev`. The existing models use databases named
`Properties` and `Users` on that server, regardless of the database named in the
connection URI. Use a separate MongoDB server for disposable development data.

Provider keys remain server-side. Listing writes currently require **Geoapify only**;
a missing Geoapify key blocks them. Lob is used only by the independent combined
module and requires a live key there because test keys return canned responses.
Provider calls have an eight-second timeout. Search/filter reads call neither.

## Folder conventions

- `models/Apartment.js`: listing schema and typed location evidence.
- `routes/properties.js`: existing authenticated routes plus search/filter routes.
- `utils/geocoding.js` and `utils/postalVerification.js`: provider translation.
- `utils/listingLocation.js`: provider composition and application acceptance policy.
- `utils/campusDistance.js`: independent distance calculation.
- `utils/propertySearch.js`: query validation, result projection and filter aggregation.
- `*.test.js`: tests beside their corresponding modules/routes.

## Listing deletion (October 21, 2026)

Purpose: let an authenticated subleaser permanently delete their own listing,
including a legacy or unverified listing, without submitting the edit form.
`DELETE /api/properties/:id` takes a listing ID and the existing bearer token;
it requires no body, photos, address verification, or provider configuration.
Success returns **200** with `{ "deleted": true }`, removes the stored listing
and its ID from the owner's `properties`, and attempts photo cleanup through
the existing photo adapter. Reads/search/profile must no longer show the listing.
Missing/invalid IDs (including a repeated deletion) return **404**; signed-out
requests return **401**; a sublessee or different owner receives **403** without
changing the listing, owner links, or photos. Database failures use the existing
server error response. Photo cleanup retains the existing best-effort behavior.
Listing deletion and owner-link cleanup are separate database writes, without a
cross-database transaction; an interrupted cleanup can leave a stale owner ID,
which profile reads do not render. Failed external photo cleanup can leave an
unused asset. No automatic retry worker or recovery UI is provided.

The edit screen consumes this endpoint through `useApi`. Its bottom Delete
Listing button opens a modal saying “Are you sure you want to delete this listing?”
with Yes and No actions. No/Escape sends no request. Yes disables repeat actions
while pending and returns to `/profile` after success. A failed request displays
an error in the modal and allows retry or cancellation, preserving the form.
Existing POST/PUT contracts are unchanged. Verification uses disposable MongoDB
and mocked photo cleanup; commands are `npm test --prefix server`,
`npm test --prefix client`, `npm run lint --prefix client`, and
`npm run build --prefix client` from `Apt/`. Browser review uses the listing demo
documented below; production/shared-database integration is a separate step.

October 21 results: **36 backend tests pass**, including successful deletion and
actual search/profile removal, authentication/role/ownership denial with unchanged
storage, malformed/missing/repeated IDs, legacy records without photos or owner
links, and an in-flight edit losing to deletion without resurrecting the record
or retaining its uploaded photos. Seven client tests, lint, build and whitespace
checks also pass. The [client handoff](../client/README.md#delete-a-listing-october-21-2026)
records browser verification of No/Escape preserving edits and Yes deleting through
the actual route and returning to an empty profile. These checks used disposable
MongoDB and mocked adapters; no shared data or live photo service was modified.
The pre-push recheck against the current address-verification implementation
passed all 46 backend tests, seven client tests, lint and build.

No new application framework, services hierarchy, Python runtime or Flask server
is introduced. The external Python experiments and Leaflet prototype remain
reference implementations; this backend ports the relevant location behavior.

## New authenticated read contracts

### `GET /api/properties/search`

Returns only listings with explicit `status: available`. Unlike the legacy browse
endpoint, absent/unknown statuses are not assumed publishable.

| Query | Meaning |
| --- | --- |
| `q` | Literal substring of address, property name, description or management company; up to 250 characters. |
| `propertyType`, `listingType`, `furnished`, `laundry` | Comma-separated values; OR within each field. |
| `utilities` | Comma-separated values; all requested utilities must be included. |
| `parking`, `petsAllowed` | Exactly `true` or `false`. |
| `minPrice`, `maxPrice` | Inclusive monthly dollar range; zero is valid. |
| `minBedrooms`, `minBathrooms` | Inclusive minimum counts. |
| `maxDistance` | Inclusive straight-line miles to the reference; unknown distances are excluded. |
| `availableFrom`, `availableUntil` | ISO date strings (`YYYY-MM-DD`); the listing must cover the requested stay. |
| `sort` | `newest` (default), `price_asc`, `price_desc`, `distance_asc`. Unknown distances sort last. |
| `page`, `pageSize` | Defaults 1 and 12; page is 1–10000 and page size is 1–48. |
| `includeMap` | Optional `true` includes the map for all matches. Browse requests it with the first card page. |

Filters across different fields use AND. Sort ties use `_id`. Unknown parameters,
duplicate scalar parameters, invalid options/ranges/dates return HTTP 400.

Response shape:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 12,
  "totalPages": 0,
  "mapScope": "current_page"
}
```

Each item contains `_id`, `name` (property name or address fallback), `address`,
`propertyType` (nullable), `listingType`, `pricePerMonth`, bedrooms/bathrooms,
availability dates, amenity fields, photo URLs, `mapStatus`, `verificationStatus`,
`coordinates` and `distance`. It excludes owner/lease-owner fields, photo storage
IDs, provider evidence and edit revision. An unresolved listing still has a card.

With `includeMap=true`, the same filtered search returns `mapScope: "all_results"`
and `map: { items, total }` alongside the card page. `map.total` counts all matching
listings. `map.items` contains the sorted matches with resolved coordinates in
range, including listings beyond the current page. Each entry contains its ID,
coordinates and the fields needed to display its pin and card, with at most one
photo URL. IDs join cards to pins. Shared coordinates may represent multiple
listings. Requests without `includeMap` retain `mapScope: "current_page"`.

The map and first card page come from one aggregation. Browse keeps that map
snapshot when appending card pages and refreshes it on a new search. The map
payload grows with the number of mappable results and is subject to MongoDB's
aggregation output limits.

Coordinates use `{latitude, longitude}`. Leaflet's `[latitude, longitude]` order
must be applied in the later frontend adapter, not guessed from legacy values.
Distance is either null or `{miles, method: "straight_line", reference: {name,
latitude, longitude}}`. Round for presentation, not in storage or filtering.

### `GET /api/properties/filters`

Takes no query parameters. Aggregates all available records and returns
`scope: all_available`, arrays of `{value, count}` for property type, listing type,
furnished, laundry, utilities, parking and pets allowed, plus numeric/date `ranges`
and a nullable distance range with units/method/reference. Empty categories return
empty arrays; no records return null ranges. Null/unsupported categories are
omitted. These are global available-listing options, not cascading facets affected
by the current search. The supported field names remain an explicit API allowlist;
option values/counts and ranges come from stored records, not frontend constants.

The existing `GET /api/properties` array contract and detail/profile consumers are
preserved. The new frontend will use `/search` and `/filters` after approval.

## Listing writes and location meaning

POST and complete-form PUT requests require `address`, `bedrooms`, `bathrooms`,
`pricePerMonth`, `leaseOwner`, `availableFrom`, `availableUntil`, and `description`.
Missing, null, empty and whitespace-only entries return HTTP 400 before provider
calls or storage changes. Description must be text. Zero numeric values remain
valid under the existing schema; the end date must be after the start date.

At least one photo is also mandatory: POST requires an accepted multipart `photos`
file, and PUT requires at least one actual kept photo or accepted new file. An
empty final photo set returns HTTP 400 with `code: photos_required`, `field: photos`
and “Please add at least one photo.” before location checks, uploads or writes.
Forged `data.photos` and unknown `keepPhotos` IDs cannot satisfy this requirement.
The 10-photo / 5-MB-per-file limits remain. Rejected removal of the last photo does
not change the database or delete stored images. Legacy photoless records remain
readable but need a photo before an edit can save. Enforcement is in the multipart
write routes, where kept photos and actual upload files can be counted together.

`createPropertiesRouter` accepts optional `uploadFiles(files)` and
`removePhotos(photos)` adapters for deterministic tests and the local demo.
Production defaults retain the existing Cloudinary behavior and credentials.

### Current geographic-only posting policy

The router uses `resolveGeographicLocation(address, {geocodeAddress?, policy?})`
with Geoapify. The `geographic-building-amenity-v3` policy accepts a `building`
or `amenity` with valid coordinates, `full_match` or `inner_part`, and positive
overall and building confidence. The U.S. country, normalized house number and
street, and state must agree. City and ZIP must also agree except for the documented
Pennsylvania variants. ZIP 16802 may use University Park or State College, and a
State College address may have ZIP 16801 in one source and 16802 in the other.
The stored address retains the submitted city and ZIP. These allowances address
geographic provider disagreements and do not establish a postal correction.

Exact city and ZIP take precedence, followed by `full_match`. Coincident
records can describe one location, with building precision preferred. When all
preferred records are amenities that agree on the full civic address and every
pair is within 10 meters, the first returned location represents the group.
Other distinct locations remain unresolved. This is a local map deduplication
decision based on the two duplicate cases in the retest. Common street suffix
and direction abbreviations are normalized. The supported input is
`[optional place name] number street [unit], city, ST ZIP`. Unit existence
and deliverability are outside this check.

Pure assessment lives in `utils/geographicAcceptance.js`. The resolver retains
the provider's address components, confidence and precision, along with the
chosen `selectedCandidateIndex`. The independent combined geographic/postal
module uses its own `GEO_*` settings.

Success stores `verificationStatus: geographic_match`, `postal.status: not_checked`,
the geographic evidence, policy ID, timestamp, map coordinates and campus distance.
It does not claim postal deliverability or verified existence. The publication gate
accepts this resolved geographic result or an existing `verified_existing` result.
No match, unresolved ambiguity and coarse results return 422. Missing Geoapify setup
or provider errors return 503. Missing setup and temporary outages have distinct
display messages. The existing client shows either beside submit and highlights
Address. Address changes still check again; accepted unchanged evidence can be reused.
Client-supplied evidence cannot bypass this server check. Required fields/photos
and the pre-upload/write rejection ordering remain unchanged.

The location schema adds `geographic_match` and postal `not_checked`; search passes
through the distinct verification status and resolved map information. The independent
`resolveListingLocation` combined module and its definition of `verified_existing`
are unchanged. Returning to required postal verification would be a separate policy
change, not an automatic consequence of configuring a Lob key.

**46 backend tests pass**, including building/amenity success, weaker alternatives,
component mismatches despite perfect scores, coincident versus distinct locations,
no postal invocation, evidence persistence, upload/write rejection ordering and edit
reuse. The [live UI review](../docs/address-verification-ui-review-2026-10-21.md)
records the first 14 ads and the subsequent retries: all four geographic failures
now have passing submissions, with an explicit ZIP correction for East Side and
complex-name addition for Alight. Four fabricated/altered-address controls were
rejected; another hit a provider timeout and safely blocked. Two source-date
failures remain unresolved. Four new imports raised the configured team database
to **14 listings**, including **12 source imports**, all with source labels and
hosted photos. Postal deliverability, source availability and permission to sublet
remain unconfirmed. [Exact October 22 demo inputs](../docs/listing-demo-inputs-2026-10-22.json)
include a live-confirmed passing amenity address and repeatedly rejected fake address.

### Earlier combined-check gate and module evidence

Before that later instruction, writes required server-generated
`verificationStatus: verified_existing`. `utils/listingPublication.js` consumes the
normalized location result independently of provider parsing. A successful check
means the existing geographic acceptance policy passed and postal deliverability
agrees. No match, ambiguity, coarse/weak matches, postal rejection/corrections or
conflicts return **422** with `code: address_not_verified`. Missing providers,
missing geographic acceptance policy, provider errors or missing evidence return
**503** with `code: address_verification_unavailable`. Both responses include
`field: address` and an “Address couldn't be verified…” message safe for display.
Unavailable verification does not mean the address is nonexistent.

The gate runs before photo upload, listing save, owner-property links and photo
deletion. Rejected edits preserve all stored listing fields and prior location
evidence. Client-supplied verification cannot bypass it. An unchanged address with
previously verified evidence reuses it; an unverified/legacy address is retried on
each valid save. Explicit `recheckLocation=true` still forces a new check. This is
not a periodic revalidation or backfill of existing available listings.

October 21 verification: all 32 backend tests pass, including photo-free creation
and non-image rejection, keeping/replacing an image, last-photo removal rejection,
and each of the eight
required fields on POST/PUT, verified creation, no-match/ambiguous/coarse/weak
results, postal conflicts and unit corrections, either provider's outage, missing
configuration/policy/evidence, forged client evidence, unchanged storage after
rejection, and concurrent edits. Providers are mocked; MongoDB is disposable.
The [client handoff](../client/README.md#required-listing-fields-october-21-2026)
records the actual browser button-click tests and reproducible listing demo.
These route/browser cases used mocked providers and no shared-database writes.
A separate live Geoapify check on October 21 returned `no_match` for one synthetic
nonsense address; composed verification remained unresolved and the publication
gate rejected it. Postal status was `not_configured`, so no live Lob check or
positive live acceptance is claimed. At that earlier stage the normal server needed a live
`LOB_LIVE_API_KEY` and a documented `GEO_POLICY_ID` / confidence policy before
legitimate live addresses can pass. Credentials were not printed or changed.

Existing multipart POST/PUT requests retain their `data` JSON and photo fields.
`data` optionally accepts `propertyName` (up to 120 characters) and `propertyType`
(`apartment`, `house`, `townhouse`, `condo`, `other`, or null). `listingType` continues
to mean `entire` or `room`; it does not describe the building. Omitting the new
fields on edit preserves existing values, so current forms remain compatible.
The current forms do not yet expose the new fields.

Location evidence is server-owned. Client-supplied coordinates, location,
verification, distance and revision fields are ignored. Creation checks the address
after normal listing validation. An address change checks the new address and
replaces all old location evidence only after successful verification. An unchanged
address reuses previously verified evidence. Legacy or unverified records are
checked on their next otherwise valid edit and cannot save if verification fails. An owner
can explicitly retry an unchanged address by sending multipart
`recheckLocation=true` alongside the normal complete edit form, including kept
photo IDs. This is useful after configuring keys or changing policy.

An atomic revision comparison prevents a delayed lookup/edit from overwriting a
newer route edit. A conflicting edit returns 409 and asks the caller to reload.
This guards overlapping server requests; it does not yet detect a browser form
that was already stale before its PUT request began.

Provider translation preserves geographic candidates, precision, match type and
confidence separately from postal deliverability and standardized address fields.
No match, ambiguity, provider failure and missing configuration remain distinct.
Raw provider error messages and key-bearing request URLs are never returned.
Evidence is excluded from ordinary model reads and card responses.

Application policy is conservative:

1. Exactly one candidate with `building` precision is required. Street, city,
   amenity and other results do not establish the building-level target.
2. Both confidence values must meet an explicitly configured policy. There are
   **no production threshold defaults**. `GEO_POLICY_ID` and both confidence
   environment variables must describe a documented team decision; otherwise
   the reason is `acceptance_policy_required` and no pin is selected.
3. Postal rejection, unit corrections, or disagreement with the geographic
   address keeps the location unresolved for map placement. Agreement currently
   requires matching primary lines (ignoring punctuation/case/spacing) and ZIP5.
   Abbreviation differences can conservatively require review.
4. A geographic result accepted by policy can supply a pin if postal service is
   unconfigured/unavailable, but cannot claim verified existence. Geographic and
   postal checks are separate capabilities.
5. `verified_existing` requires both an accepted geographic match and agreeing
   postal `deliverable` evidence. It does not establish occupancy, identity,
   permission to sublet, or overall listing legitimacy. UI wording is still open.

The test-only confidence policy proves both acceptance and rejection paths. It is
not a selected production policy. Geographic `full_match` alone is not used as
proof that every address component is correct.

## Compatibility and rollout

The October 21 write contract is stricter: description is now required, and
unverified addresses cannot be saved. Existing records remain readable; older
records without descriptions need one on edit, and unverified records must pass
verification before an edit can save (including status changes). No migration was
run. Old `coordinates`/`distanceFromCampus` placeholders
remain readable to legacy consumers but the new search endpoint never trusts them.
Absent property names fall back to addresses; absent property types and location
evidence remain unknown. No destructive migration or shared-data backfill was run.
Existing documents without revisions acquire one on edit.

Before connecting shared data: inspect the actual collection, back it up using the
team's process, document any legacy status/coordinate shapes, decide the geographic
acceptance policy, and recheck intended records through a controlled process.
Do not reinterpret old coordinates or seed synthetic data into a shared database.
The code can be rolled back without deleting additive fields; preserve the old
placeholder fields until consumers are deliberately migrated.

## Evidence and remaining limits

October 10, 2026: all 24 backend tests passed locally with Node 26.6.0 and isolated
MongoDB 8.2.6. The five original standalone Python geocoding tests also passed.
Provider adapters are mocked at the HTTP boundary in routine tests. Tests cover
success, ambiguity, coarse results, no match, malformed payloads, provider failure,
postal corrections/conflicts, confidence policy, distance, authentication, schema
validation, actual database filtering/facets, legacy reads/edits, explicit retries,
and overlapping address edits.

Client build and lint pass with no frontend source changes. No live provider check,
shared database migration, browser integration, or performance/load benchmark has
been performed in this backend stage. Substring search and aggregations are aimed
at the project prototype; indexing should follow actual query/volume evidence.
Existing photo storage and multi-document listing/user creation behavior are not
redesigned by this feature.

Provisional product choices (pending Jacob's response): optional property name with
address fallback, separate property type, and straight-line miles to Old Main.
The approximate Old Main point (40.796, -77.863) comes from the prior local public
location experiment; confirm it before treating displayed distances as finalized.
Production confidence policy and user-facing verification wording remain open.
No manual candidate-resolution UI is implemented yet; uncertain results remain
unresolved rather than silently selecting a candidate.

Provider references checked October 10, 2026 (Geoapify response fields and Lob
deliverability semantics rechecked October 21 for the posting gate):

- [Geoapify forward geocoding](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/)
- [Lob US verification API](https://docs.lob.com/#tag/US-Verifications)
- [Lob deliverability guidance](https://help.lob.com/print-and-mail/building-a-mail-strategy/managing-mail-settings)
- [Lob API key behavior](https://help.lob.com/account-management/api-keys)
- [MongoDB test binary configuration](https://typegoose.github.io/mongodb-memory-server/docs/api/config-options/)

## Poster and searcher demo logins

Build the frontend with `npm run build --prefix client` from `Apt/`. Start
`npm run dev:listing-live-review` in `server/` for local demo storage, then run
`npm run prepare:demo-logins` in another terminal. For authorized use of the
configured team database, pass `-- --shared-database` to both commands.

The setup command reuses the review poster and creates or reuses a dedicated
Sublessee searcher through the real app's signup/login routes on loopback port
5182. It verifies both roles, browse access and denial of listing creation for
the searcher, then generates `.listing-review.local/demo-cheatsheet.txt` with
both logins and the demo listing inputs/photo path. It does not post a listing
or change existing passwords. Authentication tokens and passwords are never
printed. Credentials and the cheat sheet stay in the ignored review folder
with private file permissions; they must not be committed.

October 22 integration check: both existing shared demo accounts signed in,
the searcher could browse 13 listings and its POST request returned 403. The
command reused the existing searcher credentials and regenerated the text file.
This is account/browse evidence; no additional location-provider call was made.

## Listing-validation browser demo

Run `npm run build --prefix client` from `Apt/`, then `npm run dev:listing-demo`
from `server/`. It serves the built app on loopback port 5181 with real routes and
a fresh disposable MongoDB. Sign in as `listing-demo` / `local-demo-only`. It uses
`test-support/locationFixtures.js` to supply deterministic geographic/postal API
responses through the real adapters and acceptance policy. It never loads `.env`,
uses a shared database or calls live providers. Demo photo uploads stay local: image bytes are stored as data URLs in its
disposable database through the injected photo adapter. No Cloudinary uploads
or deletions occur.
The exact address `100 Synthetic Street, Example City, PA 00000` passes;
`Provider error synthetic address` simulates a provider outage; all other text
returns no match. The test-only confidence policy is not a production decision.
The local-only `/api/demo/evidence` count endpoint helps prove failed submissions
do not save records. Stop the process to discard all demo data.

## Integrated search browser demo

Run `npm run dev:search-demo` here with port 5000 free, and `npm run dev` in
`client/`. Sign in as `search-demo` / `local-demo-only` and open `/browse`.
`search-demo.js` is a development entry point beside the existing server entry
point. It creates a fresh disposable MongoDB, inserts the eight synthetic preview
records through Mongoose, recalculates their distances, and exposes the real auth,
search, filter, detail and profile routes on loopback only. Property writes are
blocked. It does not load `.env`, accept a shared database URI, or invoke providers.
Sample coordinates are synthetic fixtures, not evidence of address verification.
Stop the process to discard this database. A fresh start resets the demo account
and JWT signing key; sign in again after restarting.

Integration evidence (October 10, 2026): 25 backend tests pass, including the
frontend loader fetching actual filtered results and global facets from MongoDB,
validation-error propagation and cancellation. Seven client tests, lint and build
also pass. Browser sign-in, filtering, card/pin selection and detail navigation
were checked against this demo. No shared database or live provider verification
has been performed.

## Shared database readiness

Set `MONGODB_URI` in ignored `server/.env` (or the environment), then run:

```sh
npm run check:database
```

This command uses the raw MongoDB driver, not Mongoose model initialization, so
it does not create collections or indexes. It reads `Properties.Apartments`,
matching the existing model's database selection, and prints counts only.
It checks status exclusions, missing location/type metadata, unused legacy
coordinates, and basic address/name/photo-container/numeric/date field shapes.
The query is capped at 15 seconds. No writes, provider calls, credential output,
listing contents, or automatic repairs occur. Prefer read-only database credentials.
A failing connection logs a generic message to avoid exposing connection details.
Exit codes: 0 for a completed check without basic-shape failures, 2 when available
records have incompatible basic shapes, and 1 for missing configuration or failure.

This is an initial compatibility check, not a full data-quality audit or a
production-readiness certification. It does not validate every nested photo or
provider-evidence field, production acceptance policy, query performance, or
whether supplied data is correct. Review its counts before choosing any migration.
Do not automatically publish records with absent statuses or reinterpret legacy
coordinates as verified locations.

October 10, 2026: all 26 backend tests pass, including counts against seeded legacy
and malformed records and an exact before/after comparison proving that the audit
left those records unchanged. The missing-configuration path was also checked.
Shared-database validation is pending configuration; no shared connection was made.
