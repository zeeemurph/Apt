# Search backend

Backend stage of the search-results feature, October 10, 2026. The approved React search page now consumes the new endpoints on `/browse`.
The development-only `/search-preview` remains fixture-backed.

## Setup and verification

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

Provider keys remain server-side. Missing keys produce `not_configured` evidence;
listing creation still works. Lob requires a live key because its test keys return
canned responses. Each provider call has an eight-second timeout; the two checks
run concurrently. No provider calls occur during search or filter reads.

## Folder conventions

- `models/Apartment.js`: listing schema and typed location evidence.
- `routes/properties.js`: existing authenticated routes plus search/filter routes.
- `utils/geocoding.js` and `utils/postalVerification.js`: provider translation.
- `utils/listingLocation.js`: provider composition and application acceptance policy.
- `utils/campusDistance.js`: independent distance calculation.
- `utils/propertySearch.js`: query validation, result projection and filter aggregation.
- `*.test.js`: tests beside their corresponding modules/routes.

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
IDs, provider evidence and edit revision. IDs join cards to pins. Only current-page
items with resolved coordinates should become pins; an unresolved listing still
has a card. Shared coordinates may represent multiple listings.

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

Existing multipart POST/PUT requests retain their `data` JSON and photo fields.
`data` optionally accepts `propertyName` (up to 120 characters) and `propertyType`
(`apartment`, `house`, `townhouse`, `condo`, `other`, or null). `listingType` continues
to mean `entire` or `room`; it does not describe the building. Omitting the new
fields on edit preserves existing values, so current forms remain compatible.
The current forms do not yet expose the new fields.

Location evidence is server-owned. Client-supplied coordinates, location,
verification, distance and revision fields are ignored. Creation checks the address
after normal listing validation. An address change checks the new address and
replaces all old location evidence. An unchanged address reuses existing evidence.
Legacy records without evidence are checked on their next valid edit. An owner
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

Schema changes are additive. Old `coordinates`/`distanceFromCampus` placeholders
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

Provider references checked October 10, 2026:

- [Geoapify forward geocoding](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/)
- [Lob US verification API](https://docs.lob.com/#tag/US-Verifications)
- [Lob API key behavior](https://help.lob.com/account-management/api-keys)
- [MongoDB test binary configuration](https://typegoose.github.io/mongodb-memory-server/docs/api/config-options/)

## Integrated browser demo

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
