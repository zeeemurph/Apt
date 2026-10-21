# Live Geoapify posting review — October 21, 2026

## Latest building/amenity update and October 22 demo

Jacob requested building **or amenity** acceptance and additional real/fake UI tests. The posting policy is now `geographic-building-amenity-v2`, implemented independently in `server/utils/geographicAcceptance.js`. The earlier building-only results below are historical.

The pure interface is `assessGeographicLocation(address, normalizedGeocoding, policy?)`. It returns unresolved/resolved map state, a reason, distinct geographic verification status, coordinates/distance and `selectedCandidateIndex`. The async `resolveGeographicLocation` wrapper still calls only Geoapify and preserves every candidate as evidence. No postal call was added.

A candidate may be a building or amenity, but must have valid coordinates, `full_match` and both confidence scores 1.0. Its explicit house number, street, city, state, ZIP5 and US country must agree with the submitted address. Common direction/street-suffix abbreviations and Pennsylvania/PA are normalized. An optional complex-name prefix and trailing apartment/unit are supported. Units are stored but their existence/deliverability is not validated. The supported input shape is `[optional place name] number street [unit], city, ST ZIP`; missing or unsupported components require correction rather than guessing.

Candidate selection considers qualifying exact matches instead of rejecting any multi-result response. Weaker or different-address alternatives do not hide a qualifying exact match. Two qualifying records with exactly equal coordinates and address components can represent one location; building is preferred over amenity there. Different qualifying coordinates remain ambiguous. No invented distance threshold merges different places. Unknown/missing components fail closed. The provider parser and evidence schema now preserve house number, street, city, state code and country code, and the schema stores the selected candidate index. Existing combined postal/geographic policy is unchanged.

### UI retries of the four blocked ads

Each trial used the actual form, source photo, Post Listing button, real Geoapify, shared MongoDB and Cloudinary. The original four addresses were retried before trying explicit corrections.

| Source | Original-address retry | Passing input | New saved record |
| --- | --- | --- | --- |
| Calder Commons | Passed: exact building; weaker amenity alternative no longer blocks it. | `520 East Calder Way, State College, PA 16801` | `6ad9053b062e16ba3bc5ffe1` |
| Collegiate Arms | Passed: exact building; weaker amenity alternative no longer blocks it. | `218 South Sparks Street, State College, PA 16801` | `6ad90547062e16ba3bc5ffe3` |
| East Side Apartments | Rejected: ad ZIP 16801 conflicts with API ZIP 16802, despite scores 1.0. | `East Side Apartments 736 E Foster Ave, State College, PA 16802` | `6ad90551062e16ba3bc5ffe4` |
| Alight State College | Rejected: two partial amenity results, apartment complex and fitness center. | `Alight State College 348 Blue Course Dr, State College, PA 16803` | `6ad9055a062e16ba3bc5ffe5` |

East Side's correction was manually entered for its second trial and disclosed in its saved description; no automatic ZIP correction was introduced. This is a Geoapify geographic agreement, not postal ZIP certification. Including Alight's advertised complex name returned a single full-match amenity, so no arbitrary choice between the complex and fitness center was necessary. These two successful amenity saves directly verify the requested type expansion.

The prior missing/reversed-date listings remain blocked; changing address rules does not fix their dates. Four added imports raised shared database counts from 10 to **14 listings**, with **12 source imports and 12 owner links**. Read-only audit confirmed all imports remain geographically labeled, source-linked and use hosted photos. No existing listing was changed and no synthetic control was saved.

### Fabricated/altered-address UI controls

All required fields and a real photo were present; these trials reached the API.

| Entered address | Actual provider evidence / app result |
| --- | --- |
| `999999999 Zzzqxv Nonexistent Road, State College, PA 16801` | City-level fallback, overall at most 0.25 and no building score; rejected. Repeated for the demo and rejected again. |
| `999999 East Calder Way, State College, PA 16801` | Street-level result, overall 1.0 but no building confidence; rejected. |
| `Alight State College 999999 Blue Course Dr, State College, PA 16803` | Several building fallbacks, overall at most 0.45 and building confidence 0; rejected. A real complex name did not rescue a fake number. |
| `123 Imaginary Unicorn Lane, State College, PA 16801` | City-level fallback, overall at most 0.25 and no building score; rejected. |
| `736 E Foster Ave, State College, PA 99999` | Provider error/timeout; app displayed the service-unavailable message and blocked posting. **Inconclusive as an invalid-address test**, not counted among the four proven address rejections. |

This phase made 12 UI submissions (6 public-source trials and 6 control trials, including the timeout and repeated demo failure), plus 4 separate read-only live candidate inspections. Geoapify was the only address provider. Raw credentials and private contacts were never logged. The small sample does not prove that every fabricated address will be rejected; fabricated advertisements using real addresses can still pass a geographic check.

### Ready-to-enter examples for Thursday, October 22

Use [the exact complete demo inputs](listing-demo-inputs-2026-10-22.json). The passing fields/photo were submitted successfully in the East Side corrected-ZIP trial. The failing address and its full form were submitted and rejected twice under v2. The photo is also available locally as `docs/demo-assets/east-side.jpg`; its original public source URL is in the JSON.

| Field | Passing example | Failing example |
| --- | --- | --- |
| Address | `East Side Apartments 736 E Foster Ave, State College, PA 16802` | `999999999 Zzzqxv Nonexistent Road, State College, PA 16801` |
| Listing type | Private room | Private room |
| Bedrooms / bathrooms | 1 / 1 | 1 / 1 |
| Monthly rent | $748 | $748 |
| Available starting / until | January 1, 2027 / August 18, 2027 | Same |
| Current lease owner | `Unconfirmed; imported public listing` | Same |
| Description | Copy the passing description from the JSON; it labels the public-source import and ZIP correction. | Copy the fabricated-test description from the JSON. |
| Photo | Select the supplied photo; at least one image is required. | Same |

Open `/create` on the live review server, enter the failing example first, choose the photo and click Post Listing. Expect the persistent address error immediately above the button, retained form fields and no new record. Then use the passing address/description and click Post Listing: expect navigation to a saved detail page with the uploaded photo. A successful demo submission creates another real shared record; the previously saved East Side record can instead be opened for the success outcome if a duplicate is unwanted.

The loopback review service is already running on port 5182. Restart instructions remain below. The demo relies on live Geoapify, database, authentication and photo-service availability; provider failures remain visible and safely block saving. Keep the geographic-only label: postal deliverability and permission to sublet are not established.

**42 backend tests pass** after this update, including deterministic building/amenity success, abbreviation handling, missing/wrong component rejection despite perfect scores, weaker alternatives, coincident records versus distinct coordinates, and partial/coarse/weak/provider failure cases. A disposable-Mongo route test proves a wrong building number cannot save, create owner links or upload photos, while a matching amenity with a weaker alternative persists all evidence and selected index. Routine tests call no live service. Existing search and edit and required-field/photo cases remain passing. The client source and combined postal module were unchanged.

## Earlier building-only decision and contract

Jacob requested that only the geographic API be required for now, with testing focused on Geoapify. Listing writes now call `resolveGeographicLocation(address, {geocodeAddress?, policy?})`; they do not call Lob. The existing combined geographic/postal module remains separately available and unchanged.

The interim policy `geographic-only-strict-v1` requires exactly one candidate, valid coordinates, `building` precision, `full_match`, and both overall and building confidence equal to 1.0. This implements the strict evaluation baseline; it is not a statistical guarantee that an address exists. Successful posting stores `verificationStatus: geographic_match`, `postal.status: not_checked`, the policy ID, timestamp, geographic evidence, coordinates and campus distance. It never stores `verified_existing` from geocoding alone.

No match, multiple candidates, partial match, coarse precision or weak/missing scores block writes with 422. Missing Geoapify credentials or provider failure block with 503. Both errors appear above Post Listing / Save Changes and highlight Address. Incomplete service configuration has a distinct message from a temporary provider outage. Lob configuration is no longer a posting dependency. Required fields and photos still apply before the API call. An unchanged address with accepted server evidence can be reused on edit; explicit recheck still works. Client-provided evidence remains ignored.

Consumers changed: `createPropertiesRouter` uses the geographic resolver by default; the location model adds `geographic_match` and postal `not_checked`; the publication gate accepts a resolved geographic match as well as existing combined verification. Search exposes the distinct status and map coordinates. No client verification badge claims postal deliverability.

## Actual UI procedure and results

Found individual public ads on Penn State's off-campus housing site. Downloaded a source photo for each; manually populated the actual posting form through browser controls, selected the photo through its chooser and clicked Post Listing one ad at a time. These submissions used the real Geoapify API, real application routes, configured team MongoDB and Cloudinary. No direct database inserts, mocked address responses, candidate overrides or pre-approved address lists were used.

Fourteen source ads were submitted in the Geoapify-only pass: **8 saved, 4 rejected by the geographic check, 2 blocked by dates before calling Geoapify**. This pass made 12 real geographic requests. Every returned candidate for these public ads had both scores at 1.0; rejected geographic cases concerned precision or ambiguity. Two separate ads at the same Aspen building were retained as separate source listings.

| Individual source | Public advertised address | Geoapify: precision / match / overall, building score | UI outcome | Saved listing ID |
| --- | --- | --- | --- | --- |
| [The Aspen Spring 2027](https://livingoffcampus.psu.edu/housing/property/the-aspen-3-bed-3-bath-spring-2027-sublet/ocp8c8yym2) | 350 Squirrel Drive, State College, PA 16801 | building / full_match / 1, 1 | Saved to shared database | 6ad90165771d64b656e19460 |
| [Alexander Court](https://livingoffcampus.psu.edu/housing/property/alexander-court-canyon-property-apartments-sublet-shared-housing-female-occupants-only/ocp77tsq5x) | 321 East Beaver Avenue, State College, PA 16801 | building / full_match / 1, 1 | Saved to shared database | 6ad9016a771d64b656e19461 |
| [East Side Apartments](https://livingoffcampus.psu.edu/housing/property/east-side-apartments/ocphje6bl3) | East Side Apartments 736 E Foster Ave, State College, PA 16801 | amenity / full_match / 1, 1 | Address rejected | — |
| [Tremont Student Living](https://livingoffcampus.psu.edu/housing/property/tremont-student-living/ocpmjbr1zl) | 201 Vairo Boulevard, State College, PA 16803 | building / full_match / 1, 1 | Saved to shared database | 6ad90173771d64b656e19463 |
| [Calder Commons spring sublease](https://livingoffcampus.psu.edu/housing/property/1-bedroom-2-3-person-occupancy-subleases-available-spring-27/ocpl941g1e) | 520 East Calder Way, State College, PA 16801 | building / full_match / 1, 1; amenity / inner_part / 1, 1 | Address rejected | — |
| [Alight State College](https://livingoffcampus.psu.edu/housing/property/alight-state-college/ocpqt8dwcz) | 348 Blue Course Dr, State College, PA 16803 | amenity / inner_part / 1, 1; amenity / inner_part / 1, 1 | Address rejected | — |
| [The Bryn](https://livingoffcampus.psu.edu/housing/property/the-bryn/ocp10rpp47) | 601 Vairo Boulevard, State College, PA 16803 | building / full_match / 1, 1 | Saved to shared database | 6ad90181771d64b656e19466 |
| [Collegiate Arms](https://livingoffcampus.psu.edu/housing/property/collegiate-arms/ocpczy6dre) | 218 South Sparks Street, State College, PA 16801 | building / full_match / 1, 1; amenity / inner_part / 1, 1 | Address rejected | — |
| [PepperMill Condominiums](https://livingoffcampus.psu.edu/housing/property/peppermill-condominiums/ocps14sy04) | 710 South Atherton Street, State College, PA 16801 | building / full_match / 1, 1 | Saved to shared database | 6ad9018c771d64b656e19468 |
| [University Terrace studio](https://livingoffcampus.psu.edu/housing/property/university-terrace/ocp1wztgg4) | 924 Bellaire Ave., State College, PA 16801 | building / full_match / 1, 1 | Saved to shared database | 6ad90194771d64b656e19469 |
| [State College Collective at Farmstead](https://livingoffcampus.psu.edu/housing/property/state-college-collective-at-farmstead/ocpn8bkzsp) | 130 Farmstead Lane Apt 136, State College, PA 16803 | Not called: date validation | Please check the highlighted fields. | — |
| [The Pointe spring sublet](https://livingoffcampus.psu.edu/housing/property/the-pointe-apartments-private-bedroom-and-bathroom-free-shuttle-to-campus/ocpmndpglj) | 501 Vairo Boulevard, State College, PA 16803 | building / full_match / 1, 1 | Saved to shared database | 6ad9019d771d64b656e1946a |
| [Aspen separate Spring Sublet](https://livingoffcampus.psu.edu/housing/property/aspen-state-college-spring-sublet/ocplvdex6e) | 350 Squirrel Drive, State College, PA 16801 | building / full_match / 1, 1 | Saved to shared database | 6ad901a3771d64b656e1946b |
| [The Bryn separate lease transfer](https://livingoffcampus.psu.edu/housing/property/spring-2027-lease-transfer-in-4bed-2bath-apartment/ocp7x1970z) | 601 Vairo Boulevard, State College, PA 16803 | Not called: date validation | Please fill in all required fields. | — |

Source fields were copied selectively as public facts and summarized, with no personal contact details. Saved descriptions begin `PUBLIC SOURCE IMPORT FOR REVIEW`, link the original ad and state that the importer is not the lease holder and that availability and permission are unconfirmed. The lease-owner field says `Unconfirmed; imported public listing`. Per-bedroom rent and source inconsistencies are disclosed in descriptions. Unknown amenity defaults are expressly unconfirmed: the current form does not offer unknown values for every amenity. These are review imports, not independently confirmed available inventory.

Farmstead's source end date was July 26, 2026 while its start was January 1, 2027; preserved rather than inventing a correction. The second Bryn ad omitted an end date; left blank rather than guessing. Neither called Geoapify or saved. Calder's conflicting rent figures also remain unresolved and that listing was not saved.

## Additional controls and earlier pass

A fabricated address (`999999999 Zzzqxv Nonexistent Road, State College, PA 16801`) was entered in the actual form with the other required fields and photo present. Geoapify returned multiple city-level candidates (overall scores at most 0.25, no building score). The app rejected it beside Post Listing and retained the form; no listing was created. This is the thirteenth live API request in the Geoapify-only pass.

Before the geographic-only decision, all 14 source submissions were tried with the combined gate: 12 reached Geoapify and 2 failed date validation. None saved because Lob was not configured. Three further actual UI retries removed the East Side property name, abbreviated Calder Way and abbreviated Sparks Street. They retained amenity-only or multiple-candidate results and also did not save. Lowering scores to 0.95 against the same recorded evidence did not resolve these cases. No additional calls were made merely to compare score thresholds. Across both passes and controls: 32 UI submissions and 28 live Geoapify calls, zero Lob calls.

Five additional source pages returned HTTP 404 on direct retrieval and were excluded rather than importing cached search results:

- [University Towers](https://livingoffcampus.psu.edu/housing/property/university-towers/ocpe1zdjwq)
- [Parkway Plaza](https://livingoffcampus.psu.edu/housing/property/parkway-plaza/ocpgjngldw)
- [The Brexx](https://livingoffcampus.psu.edu/housing/property/the-brexx/ocptsppt4c)
- [Parkway Plaza Room 705](https://livingoffcampus.psu.edu/housing/property/parkway-plaza-two-bedroom-one-bath-balcony-affordable-large-room-space/ocp96k3zm6)
- [Vairo Village junior studio](https://livingoffcampus.psu.edu/housing/property/spring-2027-private-junior-studio-at-vairo-village-jan-1-to-may-31/ocpm08g5bj)

## Persistence and integration evidence

Read-only database audits before and after show 2 listings before, **10 after**, including **8 owned by the dedicated import account and 8 matching owner links**. All eight store `geographic_match` / `not_checked`, have source labels and links, and use hosted Cloudinary photo URLs. Existing listings were not edited. The browse UI displayed 10 places, with the imported cards and geographic map pins. Team members using the same configured database can see this inventory; no remote application deployment was performed.

The review server is loopback-only, on port 5182. The database is shared; its browser server is local. The earlier port 5181 demo remains mocked and disposable, and was not used for these live results. Secrets, generated review credentials, source photos/manifests and raw local audit files remain only in ignored `server/.listing-review.local/`; no credentials or personal contact details were recorded in this report.

## Module verification and reproduction

All **40 backend tests pass** with disposable MongoDB and fixture provider responses. New cases exercise geographic-only success, no postal call, ambiguity, no match, weak/missing scores, coarse precision, partial matches, provider/configuration failure, successful save, status persistence and unchanged-address edit reuse. Existing required-field/photo rejection, forged-evidence rejection, edit/concurrency and search tests remain passing. Routine tests do not call live providers or the shared database. No frontend source change was needed for this decision.

From `Apt/server/`, run `npm test`. Normal app posting requires `GEOAPIFY_API_KEY`, MongoDB/JWT and Cloudinary configuration; the strict posting policy is defined in code, so blank combined-module `GEO_*` policy settings and missing Lob keys do not block it.

For live browser review, build with `npm run build --prefix client` from `Apt/`, then `npm run dev:listing-live-review` from `server/` for persistent local storage. `npm run dev:listing-live-review -- --shared-database` uses the configured team database and live Cloudinary and is only for authorized shared imports. It creates a dedicated review account and saves credentials in the ignored review directory. Do not indiscriminately replay successful sources: that would duplicate imports. The review server reloads the Geoapify credential from ignored `server/.env` each submission.

## Interpretation and remaining work

Keep the strict baseline while investigating the four unresolved ads. Lowering numeric thresholds cannot fix this observed ambiguity. A building plus a point-of-interest result may represent the same property, but selecting or merging candidates needs a separate documented rule and tests; none were silently added here. Missing coverage, duplicate features and genuine address problems remain possible. Public advertisements are not ground truth, so this sample does not establish a false-rejection rate or general API completeness.

Postal deliverability, unit deliverability, occupancy, identity, availability and permission to sublet were not established. A 1.0 score is provider match confidence, not proof of all those facts. Full combined `verified_existing` retains the geographic-plus-postal meaning in the independent module.

Provider reference checked October 21, 2026: [Geoapify forward-geocoding response and confidence documentation](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/). It distinguishes result type, match type and confidence; `full_match` alone is not proof that every component is correct.
