# SLAIMS

Run a synthetic two-lab inventory workspace on your own machine. The mobile and desktop layouts share one React app and one same-origin Worker API. This Week 2 build is for local evaluation. The college's existing register remains authoritative.

## Start locally

Use Node.js 22.19+ with npm. The project was tested with Node 26.13 and npm 11.20. From the repository root run

```sh
npm ci
npm start
```

Open [the inventory](http://127.0.0.1:5173/inventory). The first local visit opens a synthetic Store keeper session. Use **Local demo** in the header to change roles. Stop with Ctrl+C. No Cloudflare account, remote database, API keys or paid resources are needed. After installing the locked dependencies, all app assets, fonts, sample data and API requests are local.

| Command              | Purpose                                                                           |
| -------------------- | --------------------------------------------------------------------------------- |
| `npm start`          | Apply pending migrations, seed missing sample rows and run the local server       |
| `npm run setup`      | Run both database steps without starting the server                               |
| `npm run db:migrate` | Apply new numbered SQL files in order to local D1                                 |
| `npm run db:seed`    | Insert missing synthetic rows without resetting edits or revocations              |
| `npm run dev`        | Run the server against an already prepared database                               |
| `npm run lint`       | Check the app, Worker, scripts and tests with Oxlint                              |
| `npm run build`      | Type-check and build the production Worker and Static Assets                      |
| `npm run preview`    | Serve the latest production build on loopback port 4173 with demo access disabled |

If a fresh checkout shows a database error, stop the server, run `npm run setup` and restart. Use the exact loopback URL. If a port is occupied, stop the previous instance before restarting.

## 30-second walkthrough

1. Start as **Store keeper**. Check the nine registered assets, open EL-0248 and choose **Preview label**. Use **All laboratories** to switch to Computer Lab and see its four records.
2. Choose **Local demo → Faculty**. Only five Electronics Lab records remain. Search for EL-0248. Label preview is absent. Opening [the Computer Lab link](http://127.0.0.1:5173/inventory?lab=computer) shows access restricted.
3. Choose **View my inventory** to recover. On mobile the lab switcher sits above the cards and navigation sits at the bottom. Use **Profile** to sign out.

The third persona, **Lab in-charge**, has read access to Computer Lab alone. The label is a text preview. Scanning, printing QR labels and posting inventory movements belong to later weeks.

## Repository and data

| Path                                                                              | Responsibility                                                                                        |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [src/](src/)                                                                      | TanStack Router routes, Query session and inventory cache, Table rows, dialogs and responsive layouts |
| [worker/](worker/)                                                                | Hono endpoints, demo sessions and per-request grant checks                                            |
| [shared/contracts.ts](shared/contracts.ts)                                        | TypeScript response types and Zod schemas for identifiers and demo input                              |
| [cloudflare.config.ts](cloudflare.config.ts) and [vite.config.ts](vite.config.ts) | Worker entry, local D1 binding, Static Assets SPA fallback and Worker-first API paths                 |
| [migrations/0001_foundation.sql](migrations/0001_foundation.sql)                  | Schema, constraints and indexes                                                                       |
| [seed.sql](seed.sql) and [scripts/database.mjs](scripts/database.mjs)             | Synthetic fixtures and local-only Cloudflare CLI commands                                             |
| [public/](public/)                                                                | Logo and equipment SVGs derived from the supplied designs and [art.js](design/art.js)                 |
| [tests/smoke.mjs](tests/smoke.mjs)                                                | Direct HTTP checks for development and production preview                                             |
| [Pilot scope](docs/pilot-scope.md) and [weekly handoffs](docs/progress/)          | Pending policy and acceptance examples                                                                |

A college owns departments, labs and their locations. Composite foreign keys keep locations and assets in the same lab and college. Each asset has a unique college tag, optional serial, model, condition and location. Users have an issuer and stable subject. Lab grants carry a role, start, expiry and optional revocation time. Sessions hold a token hash, user ID and expiry. Time values are Unix seconds.

The seed provides Demo College, two departments, two labs, nine locations, nine assets, three users and four current grants. Two extra grants exercise expiry and revocation. Keep this database synthetic. Originals and private files stay in the approved archive.

The setup follows the [Cloudflare React and Vite guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/) and uses the project-local `cf` CLI. The v4-shaped placeholder in the config identifies the simulator only. The [D1 migration command](https://developers.cloudflare.com/d1/reference/migrations/) and seed script always pass `--local`. Development state lives in ignored `.cloudflare/state/`. Add a new numbered migration for each schema change. Leave applied migrations intact.

## API and access

| Request                                | Access                                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `GET /api/health`                      | Public readiness and local demo availability                                                        |
| `POST /api/demo/session`               | Local only. Same-origin JSON with exactly one persona field, using `stores`, `faculty` or `labLead` |
| `DELETE /api/demo/session`             | Local only. Same-origin sign-out invalidates the cookie and server session                          |
| `GET /api/session`                     | Authenticated user, college and active lab capabilities                                             |
| `GET /api/labs/:labId/inventory`       | Inventory grant for that lab and college                                                            |
| `GET /api/labs/:labId/labels/:assetId` | Store keeper label grant and matching asset, lab and college                                        |

The Worker maps local choices to fixed synthetic subjects. It issues a one-hour HttpOnly, SameSite=Strict cookie scoped to `/api` and replaces the old server session on switch. It checks active identity and grants on every protected request. Fields, headers, query parameters and route IDs cannot confer access. **All laboratories** combines only individually authorised lab queries. Search and filters run on those scoped rows. The [12-role capability map](worker/access.ts) leaves later actions ungranted.

The demo requires a development server build, loopback hostname and a marked synthetic college with no real college present. Production builds exclude the picker and demo routes and deny protected access. Do not expose the developer server, simulator or debug tools to the network.

**Institutional sign-in is pending.** In [requireSession](worker/index.ts), add a separate session resolver after IT approves the issuer, client registration, redirect, scopes and session policy. Validate the provider response and resolve the verified issuer and stable subject to a provisioned active user. Issue a separate secure session, reuse server-side grant checks and support revocation. Keep demo identities out of this flow. No secrets belong in source or browser variables. Hosting, live sign-in and real data each require explicit approval.

## Verify

With `npm start` running, use a second terminal for `npm test`. Run `npm run lint` and `npm run build`. Start `npm run preview` and test its locked configuration from another PowerShell terminal.

```powershell
$env:HOSTED = '1'
npm test
Remove-Item Env:HOSTED
```

On POSIX shells use `HOSTED=1 npm test`. Both suites target loopback only. The production preview should show **Sign-in unavailable**.
