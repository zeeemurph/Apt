## Address fields for posting a sublet

`/create` collects street address, city, state, ZIP code, and country. Country
defaults to United States. The U.S. form requires all five fields and accepts
five-digit ZIP codes and ZIP+4. Selecting another country makes the region and
postal code optional. Enter the street number and any unit in Street address.
The edit form reads the saved address string as a single field.

The create form assembles the address string for `POST /api/properties` and sends
the selected ISO country code alongside it in the multipart `data` JSON. The
existing listing address field stores the result, including the country name for
non-U.S. selections. When `ADDRESS_VERIFICATION_ENABLED=true`, a supplied
non-U.S. country returns HTTP 422 with `field: countryCode` before any provider
lookup or photo upload. Existing callers can continue to send the address string
alone. No new setup or database migration is required.

Run `npm test`, `npm run lint`, and `npm run build` from `Apt/client`, and
`npm test` from `Apt/server`. All 17 client and 64 server tests passed, along
with lint and the build. A browser check against the disposable listing demo
confirmed the U.S. default, switching to Canada, and highlighting missing
street and malformed ZIP fields. The route suite used synthetic verification
and disposable MongoDB to exercise successful U.S. posting, the country error,
and non-U.S. posting with verification disabled. Live providers and the shared
deployment were outside this verification.

## Mobile field focus zoom (November 12, 2026)

Shared `src/index.css` sets inputs, selects and textareas to 16px at widths up
to 700px or when any pointer is coarse (including touch devices in landscape).
This overrides smaller component fonts to prevent iOS focus zoom; the viewport
still allows manual zoom. Login, listing, search/filter and messaging controls
share this rule. Inputs, validation, API contracts and error handling are unchanged.
No additional dependencies or setup are required.

Verification: client tests, lint and production build pass. Local built-app browser
review at an actual 520 CSS-pixel viewport confirmed 16px username/password text
and no horizontal overflow; at 1920px the existing 12px desktop text remained.
These are CSS/module and local rendering checks, not physical-iPhone keyboard
evidence. Actual iOS focus behavior and broader-team deployment remain unverified.
Run `npm test`, `npm run lint` and `npm run build` from `Apt/client`.
Reference: [Flutter's documented iOS minimum form font size](https://docs.flutter.dev/ui/accessibility/web-accessibility).

## Shared page design (October 10, 2026)

The landing, sign-in/sign-up, profile, property detail, and create/edit listing
screens now share the search page's blue navigation, typography, bordered cards,
buttons, and footer. Shared styles live in `src/App.css`; search layouts remain
in `src/styles/search-results.css`. Authentication, provider adapters, and listing
request contracts are unchanged.

The landing page uses a full-width, muted autoplay background derived from Infinite
Destinations' [Flying Over State College, Pennsylvania](https://www.youtube.com/watch?v=3oJXmlT9k44).
As of October 21, `components/Hero.jsx` uses the local
`public/hero-state-college.mp4`, with a matching text-free `public/hero-poster.jpg`.
The opening/closing titles, Beaver Stadium sequence, and later sports-field shots
are omitted. The edit retains source seconds 12–49, 91–131, 139–148, and 156–162,
with one-second dissolves between excerpts. A final dissolve into source seconds
11–12 matches the first frame for a smooth 89-second loop. The source credit link and Stop/Play control were removed from
the hero at Jacob's request; the headline, shading, framing and dimensions remain.
Reduced-motion users receive the still image without loading the video. Autoplay
remains subject to browser restrictions. Playback needs no YouTube player script
or runtime video-editing dependency.

To regenerate the assets, provide a local copy of the original film and FFmpeg:

```sh
sh scripts/prepare-hero-video.sh /absolute/path/to/original.mp4
# Or set FFMPEG=/absolute/path/to/ffmpeg when it is not on PATH.
```

Hero verification (October 21, 2026): the 89-second, 1920×1080 H.264/30fps
asset decodes without errors. A contact sheet sampled every two seconds was
reviewed for titles and stadium footage. Browser review confirmed muted autoplay,
loop enabled, removed caption/control, preserved desktop layout, and no console
errors or warnings. Client build, lint, seven existing tests, and diff whitespace
checks pass. The MP4 is approximately 50 MiB. This is local module and homepage
evidence; production hosting, other browsers, and reduced-motion rendering have
not been revalidated in this pass.

Verification: `npm test` (7 passing tests), `npm run build`, and `git diff --check`.
Browser review confirmed landing layout, video playback, sign-in, demo profile,
browse-to-detail navigation, and the narrow landing layout with no horizontal
overflow (520 CSS pixels reported by the in-app browser). Create/edit forms were
updated through their shared component styles; authenticated owner form rendering
and listing submission have not been revalidated in this pass. No production
or shared database integration evidence is claimed.

# Apt client

## Persistent site header (November 11, 2026)

The shared Navbar stays at the viewport top on every route, including at the
footer. Sticky positioning preserves its space in the layout; its stacking layer
keeps page content beneath it. A ResizeObserver measures the header as links or
screen widths change, supplying `--site-header-height` for document scroll padding
and the Help sidebar offset. Topic links and focused fields can scroll below the
header, including when navigation wraps on mobile. No API contract changes.

Verification: `npm run build --prefix client` and `git diff --check` from `Apt/`.
Local browser review on the built app at port 5183 confirmed the header at top 0
after Help topic navigation and at the page bottom, with the Help sidebar below
it. At 390 CSS pixels, the wrapped header measured 126 pixels, topic headings
remained below it, and there was no horizontal overflow. The shared App shell
provides route coverage; authenticated routes were not individually rechecked.
No public deployment or broader-team migration was performed.

## Browse layout and navigation (November 11, 2026)

Browse card photos (including the missing-photo fallback) link to the same
`/properties/:id` detail route as the title. The fixture preview keeps its
photos unlinked because its records have no detail pages. Above 700px, the
list and map share a viewport-based height; the keyboard-focusable listing pane
scrolls independently, including pagination, and the map no longer sticks during
page scrolling. Narrow screens retain the existing Listings/Map toggle.
Loading, empty, error, retry and map-selection behavior use the existing contracts.
The distance disclaimer is removed from results and expanded filters, and the
shared footer no longer links to Help. Help remains in the main navigation.

Verification: `npm test --prefix client` (ten passing tests),
`npm run lint --prefix client`, and `npm run build --prefix client` from `Apt/`.
Local browser review used the isolated, read-only search demo with synthetic
records: both panes measured 620px; list scrolling changed its scroll offset
while the page stayed at zero; clicking a photo opened its matching detail page.
The footer link and results disclaimer were absent. No shared database writes,
provider calls, public deployment, or narrow-screen browser review were performed.

## Listing messaging (October 28, 2026)

The new `/messages` page has a searchable conversation sidebar and a selected
thread with incoming/outgoing bubbles. `/messages/:conversationId` links directly
to a thread. The navigation now includes Messages for both account types.
Sublessees can use the fixed **Message subleaser** button on a listing to open
a small native dialog with that same chat; Open inbox continues in the full page.
Owners see View messages. The design reuses the app's navy/blue, bordered white
surfaces, typography and buttons, with a single-pane list/thread view on mobile.

The shared `MessageThread` loads history, polls about every five seconds, sends
plain text, supports Enter/Shift+Enter, keeps failed-send drafts and offers earlier
history. The server checks participant access and stores messages in MongoDB.
See the [full messaging handoff](../docs/messaging.md) for contracts, setup,
synthetic browser logins, verification evidence and limits. Local checks pass:
60 backend tests, ten client tests, client lint/build. Browser review covered
two-way exchange, popup reuse, reload persistence, three-chat switching/search,
new/empty threads and the 520px narrow layout. No shared deployment is claimed.

The follow-up UI pass adds smooth page/chat transitions, spring-style new-message
animations and reduced-motion support, removes the Messages eyebrow/subtitle and
footer sentence, and tightens composer bottom padding. See the handoff's motion
and spacing section for the distinction between new arrivals and loaded history.

## Delete a listing (October 21, 2026)

An owner's Edit Listing page now ends with a red **Delete Listing** button below
Save Changes, outside the edit form. It opens a native modal dialog asking
**“Are you sure you want to delete this listing?”** with **No** and **Yes** buttons.
No is initially focused; No or Escape cancels and preserves unsaved edits. Yes
sends `DELETE /api/properties/:id` through `useApi` and returns to Profile after
success. Confirmation actions are disabled while deleting; failed requests remain
in the dialog with an error and can be retried or canceled. Delete is disabled
while Save Changes is pending. Form validation and address verification do not
prevent deletion. Only the owner sees the control, and the server independently
checks role and ownership.

Reproduce using the disposable listing demo documented below (`npm run build --prefix
client`, then `npm run dev:listing-demo --prefix server` from `Apt/`): create a
synthetic listing with the documented passing address and a synthetic photo,
open Edit Listing, then exercise No, Escape, and Yes. Browser review on October
21 used a separate instance on loopback port 5198 with disposable MongoDB, mocked
location providers and local-only photos. The bottom button and exact dialog
message rendered correctly; No and Escape preserved a deliberately blank,
unsaved description; Yes still deleted successfully and opened Profile with no
properties. Browser warning/error logs were empty. All 36 backend tests and seven
client tests pass, along with client lint/build and whitespace checks. Backend
cases cover ownership, missing/invalid/repeated deletion, actual search/profile
removal, legacy data, photo cleanup, and an overlapping edit.
The pre-push recheck against the current address-verification implementation
passed all 46 backend tests, seven client tests, lint and build.

This is local application integration evidence; no shared database or live photo
deletion was exercised. The [backend handoff](../server/README.md#listing-deletion-october-21-2026)
documents the contract and the limits of separate database writes and best-effort
external photo cleanup. There is no undo or archive behavior.

## Required listing fields (October 21, 2026)

The shared create/edit form requires address, bedrooms, bathrooms, monthly price,
availability start/end dates, current lease owner, **description**, and **at least
one photo**. Description and photos were made mandatory at Jacob's request on
October 21; the pitch does not supply a field-by-field mandatory list. All eight
input labels and the Photos legend have inline crimson (`#dc143c`) asterisks and a visible “Required fields” key. Native `required` attributes remain
for accessibility; decorative asterisks are hidden from screen readers.

The form uses `noValidate` to replace the browser's floating popup with a persistent,
focused `role="alert"` immediately above Post Listing / Save Changes. Clicking submit
with any required entry empty or whitespace-only displays **“Please fill in all
required fields.”** The affected controls receive `aria-invalid` and red borders.
Native validity checks still enforce numeric ranges/steps, address length/pattern,
and date constraints; invalid values get “Please check the highlighted fields.”
Equal availability dates get a specific ordering error. Invalid input never reaches
the API. The error retains the entered details and keeps the submit button nearby.

The backend now requires Geoapify only before saving, following Jacob's later
October 21 instruction. The latest policy accepts a building or amenity `full_match`,
both confidence scores equal to 1.0, and matching street number/street/city/state/ZIP.
An exact qualifying location may be selected despite weaker alternatives; distinct
qualifying locations still block posting. Success means `geographic_match`; postal deliverability is
`not_checked`. Lob's missing key no longer blocks posting.
An API rejection appears in this same error area as **“Address couldn't be
verified…”** and highlights Address. Missing service setup asks users to contact
the site administrator; provider outages suggest retrying later, without claiming
that the address is nonexistent. `useApi` preserves the optional `field` error metadata for
this highlighting; its other consumers retain the existing Error/message contract.

Security deposit, management company and roommate count remain optional.
Photos require at least one kept or newly selected image, with the existing maximum
of 10 photos and 5 MB per image. A missing photo displays “Please add at least one
photo.” above submit and marks the Photos group invalid. If other required fields
are also missing, the message asks for both fields and a photo. Removing the final
photo blocks submission until a replacement is chosen; a kept photo satisfies the
requirement on edit. The file chooser itself is not natively required because it
is cleared after selection and saved photos do not live in that input.
Listing type, furnishing, laundry, utilities, parking and pets retain their defaults.
The account supplies the listing owner. The current posting check establishes a
geographic match only. Postal deliverability, identity, occupancy and permission to
sublet remain unconfirmed.

### Reproduce the browser review

```sh
npm run build --prefix client
npm run dev:listing-demo --prefix server
```

From `Apt/`, run these commands and open `http://127.0.0.1:5181/create`.
Sign in with `listing-demo` / `local-demo-only` (disposable local credentials).
The demo serves the actual built app, auth/profile/property routes and disposable
MongoDB. It never reads `.env`, connects to a shared database, uploads photos
to an external service or calls live providers. Its injected photo adapter stores
uploaded image bytes as data URLs only in the disposable database. Only `100 Synthetic Street, Example City, PA 00000` receives
successful **synthetic** geographic/postal responses. `Provider error synthetic
address` simulates an outage; other text produces no match. The confidence policy
is test-only. `/api/demo/evidence` returns counts for verification attempts, saved
listings and owner links. Stop the process to discard its data. This replaces the
earlier form-only preview, whose submit handler did not call the API.

Earlier browser evidence (before photos became required): clicked Post Listing on the blank form and with each of the
eight required fields omitted individually; all were blocked with the summary
visible and focused above the button. A whitespace-only description was blocked.
No listing or owner link was saved, and verification attempts remained zero.
A complete form with a simulated no-match address showed the address error,
retained the entered details and saved nothing. A simulated provider outage showed
the retry-later message. Correcting to the verified synthetic address successfully
posted through the real route and opened the saved detail page. Final review
counts were one saved listing, one owner link and three verification attempts.
Edit Listing also rejected a missing description and a negative optional deposit,
with the summary beside Save Changes and the invalid input highlighted.

Photo-requirement browser evidence: a complete form without photos was blocked
with “Please add at least one photo.” focused immediately above Post Listing.
Selecting a synthetic PNG and then removing it was also blocked; adding it again
allowed creation and navigation to the saved detail page. Removing the only saved
photo in Edit Listing blocked Save Changes; reloading confirmed the original photo
was still stored. The review used the actual app and routes with disposable MongoDB,
mocked geographic/postal checks and local-only photo storage. No external photo
uploads were made.

Verification: seven client tests, lint and production build pass; all 32 backend
tests pass with isolated MongoDB and mocked provider responses. These are module
and local application integration results. A separate live Geoapify smoke check
on October 21 sent one synthetic nonsense address: the API returned `no_match`,
the composed result stayed unresolved, and the publication gate rejected it.
Postal verification returned `not_configured`; no live Lob call or positive live
acceptance test was possible. No shared-database integration was performed.
That describes the earlier combined-check experiment. The subsequent geographic-only
decision removes that postal dependency and defines the strict interim posting
policy. In the [live UI review](../docs/address-verification-ui-review-2026-10-21.md),
14 individual ads were submitted: 8 saved to shared MongoDB with hosted photos,
4 failed geographic checks and 2 failed date validation. A fabricated address was
also rejected beside Post Listing. Browse showed 10 total shared listings. All 40
backend tests passed in that first pass. The subsequent building/amenity update
has **46 passing backend tests**. All four previously blocked sources now have
successful UI submissions (East Side with ZIP 16802; Alight with its complex name).
Four distinct fabricated/altered-address controls were rejected, plus one additional
control safely blocked on provider timeout. The database now has **14 total listings**.
[Exact demo inputs](../docs/listing-demo-inputs-2026-10-22.json) are ready for
October 22. See [the backend contract](../server/README.md#listing-writes-and-location-meaning).

## Manual listing-flow review (October 21, 2026)

Used computer use to manually enter a public Spring 2027 sublet from
[Penn State's off-campus housing site](https://livingoffcampus.psu.edu/housing/property/alight-state-college/ocpqt8dwcz).
The local Vite client used the actual auth, profile and property routes against
a fresh disposable MongoDB. The test server loaded only the configured photo
service credential; it did not load the shared database connection or location
provider credentials. The imported description labels the record as a local test
and preserves source uncertainties, including conflicting utility information.

Browser evidence: required-address validation and the equal-date backend error
worked. Correcting the dates allowed text-only creation and navigation to the
saved detail page. The record appeared in Profile and Browse; searching its
building name found it through the description. After explicit approval for
external photo storage, all four source images uploaded through Edit Listing
to the configured Cloudinary account. Refresh retained the photos and listing
details, all four gallery selectors worked, and Profile/Browse displayed the
listing with a thumbnail. Captured browser warning/error logs were empty.
Creation with photos in the initial POST was not completed in this review;
the successful live photo upload used the subsequent edit request.

Observed form gaps: there is no property-name entry, so the building name must
go in the description; an unspecified parking value displays as “Not included”;
an empty roommate count displays blank on the detail page but reopens as 0 in
Edit Listing. Unspecified deposit and management company were left blank.
These are observations, not implemented fixes. Live geocoding/postal verification,
shared-database integration, mobile layout and photo size/count rejection were
not tested. The local database is discarded when the review server stops;
uploaded Cloudinary assets have a separate lifecycle.

Follow-up browser review on October 21: reordered this test listing's saved
photo array to put the living-room photo first, followed by the other apartment
photos, with the floor plan last. The current editor has no reorder control;
this was a targeted disposable-database update retaining all four existing
Cloudinary assets, not a new automatic image-classification rule. Signed out of
the subleaser account and signed in through the browser as a separate synthetic
sublessee. Profile confirmed the Sublessee role; Browse showed the listing with
the apartment-photo cover, and its detail page opened with the floor plan as the
fourth thumbnail. The navigation contained zero “Post a Listing” links and the
detail page had no “Edit Listing” link. Browser warning/error logs were empty.
This is local application evidence, not shared-database integration evidence.

## Listing wording and headings (October 21, 2026)

Listing entry links now say **Post a Listing**, and `/create` is headed
**Post Your Listing** with the existing **Post Listing** submit button.
Decorative eyebrow labels have been removed from listing forms, account pages,
browse/search preview, and landing sections/cards, with unused styles removed.
The existing subleaser access restriction and listing request contract are unchanged.

Verification: client production build, lint, and `git diff --check` pass.
Browser review against the disposable demo confirmed the posting form and its
navigation/profile links, landing headings, browse, and sign-in page. No browser
errors or warnings were reported. Submission and uploads were not retested for
this text/style change; the demo blocks listing writes.

## Integrated search

Create-listing browser verification (October 13, 2026): the current production
build was served with the actual auth, profile and property routes against a
fresh disposable MongoDB, without loading `.env` or provider credentials.
Signed-out `/create` redirected to login; a synthetic subleaser could open the
form with its lease-owner name prefilled. Required-field validation worked.
Both private-room and entire-apartment submissions saved and opened their detail
pages. The room listing preserved roommates, fractional bathrooms, parking,
utilities, dates and price, and appeared in both Profile and API-backed Browse.
Equal availability dates displayed the backend validation error; correcting the
date enabled a successful retry. No browser error/warning logs were reported.
No create-flow regression was found. This check used no photos; live Cloudinary
uploads, shared-database writes and live location providers remain unverified.
The regular search demo still blocks listing writes by design.

The authenticated `/browse` route now uses the reviewed search UI. Its loader in
`utils/searchResults.js` requests `/api/properties/search` and
`/api/properties/filters` through the existing `useApi` authentication hook.
Filter values and counts come from MongoDB. Cards link to existing detail pages;
only resolved coordinates become pins. Failed requests surface an error without
falling back to sample listings. Query changes cancel obsolete requests.

For safe end-to-end review, run `npm run dev:search-demo` in `server/` and
`npm run dev` in `client/`. Open `/login` and use the disposable demo account
`search-demo` / `local-demo-only`, then open `/browse`. All records are labeled
Demo. The server creates its own isolated MongoDB; stopping it discards the data.
It never reads `.env` or connects to a configured/shared database.


## Search-results design preview

From `client/`, run `npm ci` and `npm run dev`, then open
`http://localhost:5173/search-preview` (use the port printed by Vite).
This development-only route needs no login or backend. Its lazy import is removed
from production builds, remaining separate from the authenticated `/browse` route.

The preview uses eight synthetic listings in the backend search response shape.
Filter options/counts derive from those sample records. It makes no listing,
database, geocoding or postal API calls. Only the illustrative Unsplash photos and
OpenStreetMap tiles use external requests. Names, rates, distances and locations
are examples, not advertised properties or verified locations.

Existing folder responsibilities are retained:

- `pages/Browse.jsx`: authenticated API loader wiring.
- `pages/SearchPreview.jsx`: development-only fixture wiring.
- `pages/SearchResults.jsx`: search state, loading/retry, pagination and selection.
- `components/SearchFilters.jsx`: controls driven by filter metadata.
- `components/SearchResultCard.jsx`: name/type, monthly rate and campus distance.
- `components/ListingsMap.jsx`: Leaflet lifecycle, markers, grouped locations and selection.
- `components/SearchIcon.jsx`: shared decorative SVG icons for the page.
- `utils/searchPreview.js`: fixture data source, filtering and map grouping.
- `styles/search-results.css`: styles scoped to the preview page.
- `public/logo-no-text.png` and `public/logo-with-text.png`: supplied, unmodified
  brand assets. The compact mark appears in navigation and the favicon; the full
  logo appears in the search footer.

Select a card's Map button to select its pin. Select a pin to highlight, reveal
and focus the corresponding card. The map includes all matching listings with
resolved locations, including listings beyond the first card page. Select a
group bubble to see its members. Unresolved locations stay available as cards.
On mobile, Listings/Map controls switch views.

Search/filter/sort/page state is reflected in URL parameters. Changing filters
resets pagination. The Preview state selector demonstrates loading, no results,
and a recoverable error; these are review controls, not production features.
The loading demonstration lasts 30 seconds unless another state is selected.

```sh
npm test
npm run lint
npm run build
```

Validation on October 10, 2026: five unit tests pass for derived filters, combined
queries, distance exclusions, sorting/pagination, shared-coordinate grouping and
request cancellation/error states. Lint and production build pass. Browser checks
covered desktop and 390px mobile layouts, card-to-pin and pin-to-card selection,
shared locations, filtering, sorting, second-page results, error recovery, empty
state reset, keyboard activation and absence of horizontal overflow on mobile.
Photos and map tiles loaded; browser error/warning logs were empty at verification.

The integrated-browser blank-page issue was reproduced and corrected by moving
the global white background from the universal selector to `body` in `App.css`.
The content had been present in the DOM without errors but was not visibly painted.
After the correction, the integrated browser visibly rendered the cards, map and
navigation; card-to-pin selection worked and error/warning logs were empty. Both
logos loaded at desktop and narrow widths, with no horizontal overflow in the
narrow-layout check. The five frontend tests, lint and build passed again.

Integration validation on October 10, 2026: seven frontend tests and 25 backend
tests pass, including the actual frontend loader against Express and isolated
MongoDB. Lint and production build pass. Browser checks confirmed authentication,
database-derived filtering, card/pin selection and detail navigation. Production
confidence policy and final campus-reference/verification wording remain open.
The shared database and live providers have not been connected or modified.

The Leaflet map retains the prototype's OSM tile URL and attribution. It uses
Leaflet 1.9.4, fits the search results' mappable locations, and does not prefetch areas.
See the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Browse map zoom and listing groups

Scroll or pinch over the map to zoom smoothly around the pointer. Wheel and
trackpad gestures move about three times as far as in the first smooth-zoom
version. As the map zooms, it scales the loaded tiles while the next ones load.
Zooming out quickly can reveal areas that are still loading. With reduced
motion enabled, the map applies fractional zoom changes directly. The zoom-out
limit is the closest whole zoom level that fits Pennsylvania's extent in the
current map pane.
The state extent comes from the [Pennsylvania Fish and Boat Commission county map](https://fbweb.pa.gov/arcgis/rest/services/PFBC_Map_Services/Counties_OnLineShared/MapServer).

When zoom settles, callouts group if more than 25% of their rectangular screen
area overlaps.
Each group bubble shows the number of listings it contains. Select it to ease
the map toward the group over about 640 ms. The old cards fade out, and the
matching cards slide into place. Each click adds at most 1.25 zoom levels and
respects the zoom needed to keep the group in view. If distinct locations are
still close at that scale, their bubbles slide apart and use lines to mark
the locations. A group at a single location highlights its bubble and shows
its cards at the current zoom. Listings with identical coordinates share a
bubble during group expansion. With reduced motion enabled, both panes update
immediately.
On phones, the Listings tab shows the group count. At maximum zoom, callouts
that would overlap are offset and connected to their original locations by
lines, including listings at the same address. Show all listings clears the
cards filter, and Show all pins also resets the map view.

Use the [local app setup](../README.md#local-development) and open `/browse`,
or open `/search-preview` in Vite development with sample listings. From `Apt`,
run `npm test --prefix client`, `npm run lint --prefix client`, and
`npm run build --prefix client`. The deterministic map tests cover the exact
overlap threshold, group counts, and callout placement at maximum zoom.

All 22 client tests, lint, and the production build passed. Chrome fixture
checks on `/browse` covered wheel and trackpad input over the map, page input
outside it, the popup, mouse and keyboard group activation, matching cards,
individual callouts at a shared location, and the zoom-out limit at desktop
and mobile widths. A Chrome fixture delayed replacement tiles by 650 ms. The
map stayed visible as the same wheel input moved 1.5 zoom levels, up from 0.5.
A separate Chrome fixture confirmed that six dense listings ease from zoom 15
to 16.25, fade and slide the matching cards into place, and expand to five
visible callouts when two listings share coordinates. Mobile and reduced-motion
modes also passed.
Safari gesture events were simulated. Physical Safari, physical phones, and
shared deployment remain unverified.

## Original framework notes

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Help page (October 28, 2026)

Public `/help` replaces the header/footer “How it works” link and is also linked
from the landing overview. It covers current renter/poster workflows, subletting,
search tips, scam checks, and geographic address verification limits. See the
[feature contract, research, setup, local verification and limits](../docs/help.md).

## Apartment detail layout (November 11, 2026)

The property detail page places its photo gallery on the left and availability
and details on the right, with the description below both columns. The gallery
uses a square, centered cover crop and roughly 62% of the column space; the right
column uses tighter card padding and detail spacing. At widths of
800px or less these sections stack. Missing photos retain the existing placeholder;
loading/error states and listing/messaging interfaces are unchanged.

The Message subleaser trigger and popup now render through a portal to the document
body so the page entrance animation cannot make the fixed trigger scroll with the
page. Existing role permissions and owner inbox navigation remain in place.

Local verification: client lint and production build pass. Chrome review of the
local app confirmed the desktop columns, description below, fixed trigger before
and after scrolling, and stacked layout at 390px. This was a read-only listing
review; sending messages and shared deployment were not revalidated.

Photo-size refinement: production build and whitespace checks pass; local Chrome
review confirmed the larger square crop and narrower details at desktop width.

Heading refinement: the posted date sits directly beneath the listing title,
and the full stored address appears in a card above availability in the right
column (stacked below the gallery on mobile). The heading uses `propertyName`,
then a legacy building-name prefix before a numbered street address, then the
first comma-separated address line. This is display formatting only; no saved
listing or API contract changes. Legacy names containing digits may fall back to
the first address line. Client build, lint and whitespace checks pass; read-only
local Chrome review confirmed East Side Apartments as the heading, its posted
date underneath, and the full address on the right. Mobile was not rechecked
in this refinement; broader-team migration and deployment remain unverified.

## Compact mobile navigation and browse (November 11, 2026)

Jacob approved the compact browse concept for screens up to **700 CSS pixels**.
This implementation adds a 56px single-row header with the existing icon logo and
hamburger disclosure, icon/short-value filter buttons, the existing Listings/Map
switch, and single-column cards with 156px photos, price first and two-line titles.
The mobile result/sort toolbar is removed visually; result/error announcements
remain available to assistive technology, and sorting moves into More filters.
No property-description tab or additional map toolbar is introduced. Desktop
navigation, filters, sort toolbar, cards and map retain their existing layout.

### Interface and behavior

- `Navbar.jsx` retains existing role/account-dependent destinations. The mobile
  disclosure closes on selection, outside pointer press, Escape or breakpoint
  changes. Escape returns focus to its toggle. Desktop links remain inline.
- `MobileSearchFilters.jsx` consumes the same `params` and `filters` metadata as
  `SearchFilters.jsx`, plus `onApply(URLSearchParams)`. It lives alongside that
  component in `SearchResults.jsx`, with CSS selecting which controls are visible.
  Type, space and budget open focused native modal dialogs; More filters opens all
  criteria and sorting. Icons keep accessible names and selected values.
- Changes remain drafts until Apply. Close, Escape and backdrop dismissal discard
  them. Apply passes a copied query to the existing search page, which resets
  pagination and preserves search text and unrelated query parameters. Reset
  filters clears draft criteria/sort; Apply commits the reset. Native numeric/date
  constraints run before submission. Native modal behavior contains focus and the
  closing handler returns focus to the triggering mobile button.
- `SearchResultCard.jsx` adds only a mobile listing-type label; CSS reorders the
  existing price/title and reduces photo height. Existing links, missing-photo
  fallbacks, unresolved locations, map selection and pagination are retained.
- Existing search loading, empty, failed-request and retry interfaces remain in
  use. No backend/provider interface, credentials, listing records or permissions
  are changed. The expanded desktop filter controls remain separate and unchanged.

### Setup and verification

No new dependencies or environment variables. From `Apt/`:

```sh
npm test --prefix client
npm run lint --prefix client
npm run build --prefix client
```

The regular server serves the updated build at `http://127.0.0.1:5183` when running
as documented in the root Apt README. For deterministic UI states, run the Vite
client and open `/search-preview`; choose Normal, Loading, No results or Error.
This preview uses synthetic data and does not access shared listing/provider APIs.

**Module evidence:** all ten existing client utility tests, lint, production build
and whitespace checks pass. Utility coverage includes loader errors/cancellation,
filtering, pagination and unresolved/shared-location map grouping; these tests do
not constitute new automated interaction coverage for the menu or filter dialog.

**Local browser evidence:** Chrome review at 320px and 390px showed no document
horizontal overflow. At 390px, the header measured 56px, the first listing began
at approximately 292px from the document top and its photo measured 156px. Checked
hamburger disclosure/Escape, room filtering, budget draft cancellation, combined
budget/room/sort application, reset, Listings/Map switching and pin-to-list view
transition. Native filter dialogs rendered with labeled controls and visible
Apply/Reset actions. The fixture preview displayed empty and simulated provider
failure states and returned to results through Try again. No browser warning/error
logs were captured during the reviewed flows. At 700px mobile controls remained
visible; at 701px desktop controls returned. At 1440px, before/after bounding boxes
matched for navigation, logo/links, page heading, search controls, toolbar, results
layout, first card, photo and card body. Regular-app checks were read-only.

**Limits:** this is local Chrome browser and module evidence. Real iOS/Android
keyboards, touch gestures, screen readers and broader-team deployment remain
unverified. The compact header applies site-wide on phones, while card/filter
changes are scoped to browse/search preview. Property-detail layout, photo upload,
messaging and address-verification decisions are outside this change.

## Installable phone app over Tailscale (November 11, 2026)

The production client is a PWA named **Nittany Leasing**, with a root-scoped
manifest, standalone display, 192px/512px icons derived from the existing logo,
and a 180px Apple touch icon. Production startup registers `/sw.js`; Vite
development leaves service workers unregistered. No added dependencies.

Purpose and contract: the input is a visit to this app's HTTPS origin. Supported
phone browsers can install that origin as a standalone Home Screen app. All routes,
API requests and authentication retain their current contracts. Login storage is
specific to the HTTPS origin, so signing in again on the phone is expected.

The worker caches only `/offline.html`. Successful navigation remains network-only;
failed navigation shows a connection/retry page. API requests (including errors),
non-GET requests, images, map tiles, messages, listing records and the hero video
are not cached by the worker. Existing in-page network errors remain unchanged.
There is no offline posting, message queue or push notification support. If worker
registration fails, the live site still works. App updates load from the network;
old app-specific offline caches are removed when the new worker activates.

### Private HTTPS setup and installation

Build the client and keep the regular persistent-data server running, as described
in the root Apt README. Then, on the host Mac with Tailscale connected:

```sh
tailscale serve status
# When no existing root HTTPS service conflicts:
tailscale serve --bg http://127.0.0.1:5183
```

Serve reports the private `https://<machine>.<tailnet>.ts.net/` address. Connect the
phone to the same tailnet and open that address. This setup uses Serve and remains
subject to tailnet access rules. The local Node listener stays on loopback.

- iPhone: open in Safari, Share → Add to Home Screen; enable Open as Web App
  if offered, then Add.
- Android: open in Chrome, menu → Install app / Add to Home screen.

Keep the Mac awake, its app server running, and Tailscale connected on both devices.
`--bg` persists the Tailscale proxy; it does not start Node after a reboot. To stop
this proxy: `tailscale serve --https=443 off`. No machine-specific hostnames or
credentials are needed in application source.

### Verification and limits

`npm test --prefix client` includes four deterministic worker tests: network success
without caching, offline navigation fallback, API/write/asset/cross-origin bypass,
and cleanup scoped to old app-specific caches. All 14 client tests, lint, production
build and whitespace checks pass. Live private HTTPS checks confirmed landing and
deep-link HTML, manifest, worker, offline document, all three exact icon dimensions,
API health and JSON 404 behavior. Chrome rendered the app through its private HTTPS
address and exposed the manifest and touch-icon links. Existing backend behavior
was not modified; no shared records were written during verification.

Phone Home Screen installation, actual browser-worker offline activation and physical
iOS/Android behavior still require device review. This is a private local hosting
setup, not broader-team deployment. Follow current [Tailscale Serve documentation](https://tailscale.com/docs/reference/tailscale-cli/serve),
[MDN installability guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
and [Apple installation instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)
when reproducing on other machines.

## Listing utilities (December 1, 2026)

Create Listing and Edit Listing offer separate Natural gas and Heat choices,
plus Hot water and Cable TV. Above the checkboxes, the right side of the
helper-text row shows the selection count and the Select all text button.
It changes to Clear all when all nine are checked. There is no additional setup.

The existing `onSubmit(FormData)` interface still sends a `utilities` array in
the listing data. The new supported values are `gas`, `heat`, `hot-water`, and
`cable-tv`. Property details and search filters use the same labels as the form.
The API continues to accept the older `gas/heat` value. On edit, it appears as a
previous selection that the poster can explicitly replace. It remains searchable
as its own value because it does not say which specific service was included.

Run `npm test --prefix client`, `npm run lint --prefix client`,
`npm run build --prefix client`, and `npm test --prefix server` from `Apt`.
The server route tests use a disposable MongoDB with fixture location and photo
adapters. They cover saving and filtering the new values and retaining legacy
values after edit. Local Chrome checks covered desktop and mobile creation and
mobile editing. The broader team's deployment was outside this verification.

## Deposit entry and utility selection (November 18, 2026)

The shared `ListingForm.jsx` used by Create Listing and Edit Listing now accepts
the security deposit directly through an optional dollar-amount text field with
a decimal keyboard hint and no stepper. Blank, zero, whole-dollar amounts and
amounts with one or two decimal places are accepted. Negative amounts, nonnumeric
text and excess decimal places use the existing highlighted-field validation.
Enter plain numbers without dollar signs or grouping commas, such as `1500.50`.

**Select all** above the six included utilities selects every option; unchecking
it clears them. Individual choices remain editable, and partial selections show
the native mixed checkbox state. Its state is derived from the current utility
values, including values loaded for editing. The existing `onSubmit(FormData)`
interface still sends the deposit as entered and utilities as an array of known
values. No backend contract or additional setup is needed.

Verification from `Apt/`: `npm test --prefix client`, `npm run lint --prefix client`
and `npm run build --prefix client` pass (14 existing client tests). Local Chrome
review with `npm run dev:listing-demo --prefix server` confirmed direct `1500.50`
entry; rejection of `-1`, `abc` and `1000.999`; acceptance of blank, `0`, `1000`
and `1500.50`; selecting all six, individual deselection/mixed state, restoring
all from mixed, clearing all and keyboard Space activation. Invalid submissions
were blocked locally with required fields empty. This is component/browser
evidence; no listing was saved and no shared database or live provider was used.
Edit-page persistence, physical mobile keyboards and broader-team deployment
were not reviewed in this change.

## Infinite apartment cards (November 19, 2026)

Browse and search preview now append the next six-item API page when the end
of the loaded cards approaches the viewport, replacing Previous/Next navigation.
Input is the current search/filter/sort query; output is the accumulated ordered,
deduplicated cards. Each changed query starts at page one and resets the list
scroll. Existing `page` links also start at page one.
Loading stops at `totalPages` and all-results text
marks the end. An append failure retains cards and offers Try again. Initial
failures keep the existing full-page retry. Cancelled or obsolete requests cannot
replace a newer query. Load more places also supports manual/keyboard loading.

Verification: `npm test --prefix Apt/client` (15 tests),
`npm run lint --prefix Apt/client`, `npm run build --prefix Apt/client`.
Deterministic module coverage checks ordered accumulation, overlapping IDs,
empty pages and unchanged inputs, alongside existing provider-error and
cancellation tests. Browser scroll behavior and shared deployment have not been
verified for this change. Offset pagination can miss records if listings change
between page requests; duplicate IDs are suppressed.

## Full search map (December 1, 2026)

Browse loads all mappable results with the first page of cards. Filters and
search text apply to both panes. The map caption counts mapped listings against
the full search total, including when multiple listings share a bubble. List
scrolling continues to load cards in pages. A pin for a listing beyond the loaded
cards opens its card directly. Group bubbles open the cards for all their members.
Select **Show all listings** to return to the paginated list.

The [search contract](../server/README.md#get-apipropertiessearch) describes the
`includeMap=true` option and compact card fields. For local review, use the
[integrated search demo](../server/README.md#integrated-search-browser-demo).
From `Apt/`, run `npm test --prefix client` and `npm test --prefix server`.
The route regression covers 59 matching listings, a six-card first page, and
the exclusion of unresolved and invalid coordinates from the map. In an isolated
Chrome check against Express and disposable MongoDB, 58 of 59 listings were
mapped before scrolling. Desktop and mobile checks covered off-page pin
selection, with desktop checks also covering groups, search and append retry.
The client and server suites, lint and production build passed. Shared deployment
was outside this verification.

The regular local app on port 5183 now serves the updated client and API. A
read-only Chrome check against the configured database showed 59 of 61 matching
listings on the map with six cards loaded and no card scrolling. Selecting a
12-listing group opened its cards, and scrolling the restored list added cards
while the map count stayed the same. The mobile Map tab also showed all 59.

## Scroll position on page navigation

Opening a different page through the top navigation resets the document to the
top on desktop and in the mobile menu. Same-page changes such as Browse filters
and switching Messages conversations preserve document scroll. Help topic links
and browser history keep their native scroll behavior.

To verify locally, run the client and navigate from a scrolled Help page to Home
using the logo, from a scrolled Home page to Help, and from a scrolled Help page
to Sign In. Each destination should start at the top. These checks passed in
local Chrome at 1280px and 390px, including a Help topic link and navigating away
during its smooth scroll. All 17 client tests, lint, and the production build
passed. Shared deployment remains unverified.

## Posting a listing description

On `/create`, the Description field has guidance about the space, shared or
included features, the campus commute, extra costs, and flexible dates.
`CreateListing.jsx` chooses one of five original examples at random when the page
opens and passes it to `ListingForm.jsx` as the `descriptionExample` prop. The
selection stays steady while the form is open. The field starts empty and still
requires the poster’s own description. The examples draw on topics in
[Penn State’s housing guidance](https://studentaffairs.psu.edu/student-life/housing).

Use the [existing local setup](../README.md#local-development) and open `/create`
as a subleaser. From `Apt/`, all 17 tests in `npm test --prefix client`, client lint,
and the production build passed. Isolated Chrome checks verified that all five
examples fit at 320, 390, 421, 700, and 1280 pixels, along with label and help text associations, stable
placeholder text while typing and clearing, required-field validation, and
loading an existing description on Edit Listing. The browser check used synthetic
responses. Shared deployment remains unverified.
