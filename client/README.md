## Shared page design (October 10, 2026)

The landing, sign-in/sign-up, profile, property detail, and create/edit listing
screens now share the search page's blue navigation, typography, bordered cards,
buttons, and footer. Shared styles live in `src/App.css`; search layouts remain
in `src/styles/search-results.css`. Authentication, provider adapters, and listing
request contracts are unchanged.

The landing page uses a full-width, muted autoplay YouTube background of Infinite
Destinations' [Flying Over State College, Pennsylvania](https://www.youtube.com/watch?v=3oJXmlT9k44).
`components/Hero.jsx` owns the video ID and loads the privacy-enhanced player
behind the headline. The publisher's thumbnail remains as a fallback. The original-video link remains available
if embedding is blocked. This is an externally hosted film, not a licensed local
video asset; availability, player branding, and playback depend on YouTube.
The video loops with controls hidden. A Stop/Play button removes or restarts the
player. Reduced-motion users initially receive the still image. Autoplay remains
subject to browser restrictions. The hero spans edge to edge beneath navigation.

Verification: `npm test` (7 passing tests), `npm run build`, and `git diff --check`.
Browser review confirmed landing layout, video playback, sign-in, demo profile,
browse-to-detail navigation, and the narrow landing layout with no horizontal
overflow (520 CSS pixels reported by the in-app browser). Create/edit forms were
updated through their shared component styles; authenticated owner form rendering
and listing submission have not been revalidated in this pass. No production
or shared database integration evidence is claimed.

# Apt client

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

Select a card's Map button to select its pin. Select a pin (or a listing in a
shared-location popup) to highlight, reveal and focus the corresponding card.
The map represents the current page only. Unresolved locations stay on cards
without a pin. Multiple listings at exactly the same coordinates share a marker
with a choice of listings. On mobile, Listings/Map controls switch views.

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
Leaflet 1.9.4, fits only currently displayed pins, and does not prefetch areas.
See the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Original framework notes

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
