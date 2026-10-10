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

## Search-results work

The [backend interface, setup, validation and limitations](server/README.md) describe
the new search/filter endpoints and location modules. The current browse screen
still uses its existing endpoint. The [frontend review page](client/README.md) is
available at `/search-preview` while running the client development server. It
uses fixtures with linked Leaflet pins and cards, working filters, sorting,
pagination and responsive views. It will connect to backend data only after
Jacob's explicit approval.

```sh
npm test --prefix server
npm test --prefix client
npm run build --prefix client
npm run lint --prefix client
```

The backend suite uses its own disposable local MongoDB server and synthetic
fixtures. It does not connect to the shared database or make live provider calls.
