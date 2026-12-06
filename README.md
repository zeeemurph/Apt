# Apt

Penn State / State College subletting application: React/Vite client and
Express/Mongoose server. This checkout retains the team's
[GitHub repository](https://github.com/zeeemurph/Apt).

## Existing structure

- `client/src/pages`: routed screens.
- `client/src/components`: reusable UI components.
- `client/src/hooks`, `context`, `utils`, `styles`: existing client support code.
- `server/routes`: HTTP routes and authentication boundaries.
- `server/models`: MongoDB/Mongoose schemas.
- `server/utils`: provider adapters and focused backend functions.
- Tests live beside the backend modules and routes they exercise.

## Local development

Install dependencies with `npm ci` at the root and in `client/` and `server/`.
Configure `server/.env` using `server/.env.example`, then run `npm run dev` from
this directory. Existing MongoDB models use the `Users` and `Properties` databases.
Never commit credentials or private listing/applicant information.

To run the built app with the configured persistent database (without a review
banner or seeded messaging data):

```sh
npm run build --prefix client
cd server
HOST=127.0.0.1 PORT=5183 npm start
```

Open `http://127.0.0.1:5183`. The regular server serves the client and API together;
client deep links work, and unknown `/api` routes return JSON 404 responses.
It reads `server/.env`; use existing accounts from that database. A session from
the disposable messaging demo expires when switching to this server. The
`dev:messaging-demo` command remains a separate synthetic review tool.

October 28 live-data switch: the regular server replaced the disposable demo on
port 5183. Read-only integration checks confirmed existing-account login, search
with 14 stored listings, filter metadata and the account's empty persistent inbox.
The landing, browse and messages client routes returned the built app without
the injected demo banner. Chrome refresh removed the banner and redirected the
old demo session to sign-in. No listing or message was created during these checks.
This runs locally against the configured team database; it is not a public deployment.

## Search-results work

The [backend interface, setup, validation and limitations](server/README.md) describe
the new search/filter endpoints and location modules. The authenticated browse screen
now uses these search/filter endpoints. The [frontend review page](client/README.md) is
available at `/search-preview` while running the client development server. It
uses fixtures with linked Leaflet pins and cards, working filters, sorting,
pagination and responsive views. It remains separate from the API-backed `/browse` page.
For isolated database review, run `npm run dev:search-demo --prefix server`;
see the server README for the disposable demo account and setup.

```sh
npm test --prefix server
npm test --prefix client
npm run build --prefix client
npm run lint --prefix client
```

The backend suite uses its own disposable local MongoDB server and synthetic
fixtures. It does not connect to the shared database or make live provider calls.

## Listing validation

Posting requires the required fields, description, at least one photo, and a
server-side geographic address match. Geoapify building and amenity candidates
are checked against the submitted address; postal deliverability is not claimed.
New listings can have up to 10 bedrooms and 10 bathrooms. The form and create API
enforce the cap, and the form supports half-bath increments. The server test suite
checks values at and above the cap.
See the [backend contract](server/README.md#listing-writes-and-location-meaning),
[live UI review](docs/address-verification-ui-review-2026-10-21.md), and
[October 22 demo inputs](docs/listing-demo-inputs-2026-10-22.json). The demo photo
is included under `docs/demo-assets/`; keys and local review credentials are ignored.

## Messages

Signed-in sublessees can open **Message subleaser** on a listing, send through a
chat popup and continue on the new **Messages** page. Subleasers reply from their
inbox. Separate conversations, message bubbles, timestamps, search, history
pagination and mobile list/thread navigation use the existing page design.
Messages are stored in the new MongoDB `Messages` database, with access limited
to the two participants. See the [messaging contract and handoff](docs/messaging.md)
for endpoints, database permissions, local tests and scope.

For an isolated review, build the client and run
`npm run dev:messaging-demo --prefix server`, then open
`http://127.0.0.1:5183/messages`. Synthetic renter `chat-renter` and owner
`chat-owner` use `local-demo-only`. The demo discards its data on stop and never
contacts real recipients. Local verification: 60 backend tests, ten client tests,
lint and build pass; browser review confirmed two-way messaging and popup/inbox
continuity. Shared deployment remains unverified.

## Phone installation

The production client now supports Home Screen installation as **Nittany Leasing**.
Run the regular server and expose port 5183 with private Tailscale Serve HTTPS;
connect your phone to the same tailnet and install from Safari or Chrome. The Mac
must stay awake with Node and Tailscale running. See the [PWA handoff](client/README.md#installable-phone-app-over-tailscale-november-11-2026)
for setup, offline behavior, verification and device-review limits.
