# Live Polls & Q&A Starter Kit

Self-hosted live audience polls and Q&A, built on Next.js, Postgres and Server-Sent Events. Hosts sign in with an email magic link or Google, create an event, and share a short join code and QR code. Attendees join from their phone without an account. They vote on live polls (single choice, multiple choice, word cloud, 1–5 rating), ask questions and upvote others. Results update instantly on every phone, the host console and a full-screen presenter view. You don't need Pusher, Ably or any separate realtime service: Postgres `LISTEN/NOTIFY` fans out updates and the app streams them over SSE. The kit deploys to Vercel and Neon in a few minutes.

## Screenshots

| Host control view | Presenter view | Attendee (mobile) |
| --- | --- | --- |
| ![Host control view](docs/screenshots/host-control.png) | ![Presenter view](docs/screenshots/presenter.png) | ![Attendee on mobile](docs/screenshots/attendee-mobile.png) |

> Replace the images in `docs/screenshots/` with your own branding.

## Features

- **Host accounts.** Auth.js email magic link plus optional Google sign-in, stored as database sessions.
- **Events.** Each event gets a 6-character join code with no look-alike characters, a QR code and a copyable link.
- **Anonymous attendees.** No account needed and the display name is optional; attendees can change it later.
- **Four poll types.** Single choice, multiple choice, word cloud and 1–5 rating. The host opens and closes polls live, one active poll at a time.
- **Audience Q&A.** Attendees ask questions (optionally anonymously) and upvote. The host pins, marks as answered, hides or unhides questions, and can close Q&A.
- **Live everywhere.** Results and questions update in real time over SSE on attendee phones, the host console and the presenter view.
- **Presenter view.** Full-screen and dark for projectors, with the join code and QR code always visible. It switches automatically between the live poll and the top questions.
- **Integrity enforced in the database.** One vote per attendee per poll, one upvote per attendee per question, and one open poll per event.
- **Rate limiting.** Question submissions are limited per attendee and per IP, using Postgres only.
- **CSV export.** Download poll results and the full question list, including hidden questions. Cells are protected against spreadsheet formula injection.
- **Accessible, responsive UI.** Works down to 375px, has labelled controls and visible focus, and meets AA contrast in light and dark mode. Rebrand it with CSS variables.
- **Tested.** Vitest unit and integration tests (including concurrent voting and duplicate-vote rejection) and Playwright end-to-end tests, all run in GitHub Actions.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript strict |
| Styling | Tailwind CSS 4 with design tokens in CSS variables, Geist Sans and Mono (self-hosted) |
| Database | PostgreSQL with Drizzle ORM and `postgres.js` (Neon in production) |
| Auth | Auth.js v5 (`next-auth`) with the Drizzle adapter, Nodemailer magic links and Google |
| Realtime | Server-Sent Events plus Postgres `LISTEN/NOTIFY` |
| Validation | Zod at every server boundary |
| Tests | Vitest, Playwright, Mailpit for magic-link emails |

## Quickstart

Requires Node.js 22+ and Docker.

```bash
git clone <your-repo-url> live-polls && cd live-polls
npm install
npm run env:init          # creates .env with a random AUTH_SECRET
docker compose up -d      # Postgres on :5432, Mailpit inbox on :8025
npm run db:migrate
npm run db:seed           # optional demo data
npm run dev
```

Open http://localhost:3000.

- **As a host:** go to **Host sign in**, enter `demo@example.com` (the seeded host) or any email, then open the magic link in Mailpit at http://localhost:8025.
- **As an attendee:** open a private window and go to http://localhost:3000/e/TEAM26.

### Tests

```bash
npm test                  # unit + integration (uses the livepolls_test database)
npx playwright install chromium   # first time only
npm run test:e2e          # builds the app and runs Playwright against livepolls_test
npm run lint && npm run typecheck
```

Tests only run against a local database whose name contains `test` (default `postgres://postgres:postgres@localhost:5432/livepolls_test`, created by docker compose). Override it with `TEST_DATABASE_URL`. The guard in `tests/test-database.ts` refuses anything else, so tests can never truncate a production database.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string. On Neon, use the **pooled** URL. |
| `DATABASE_URL_UNPOOLED` | On Neon | Direct connection used only for `LISTEN/NOTIFY`, which poolers don't support. Falls back to `DATABASE_URL`. |
| `DATABASE_POOL_MAX` | No | Max DB connections per server instance (default `10`). |
| `AUTH_SECRET` | Yes | Random secret for sessions and magic-link tokens. `npm run env:init` or `openssl rand -base64 32`. |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | No | Google OAuth client. The Google button is shown only when both are set. |
| `AUTH_URL` | No | Public URL. Only needed when self-hosting behind a proxy. |
| `EMAIL_SERVER` | In production | SMTP URL for magic links, e.g. `smtps://resend:<api-key>@smtp.resend.com:465`. If empty in development, links print to the console. |
| `EMAIL_FROM` | No | Sender for magic-link emails. |
| `APP_URL` | No | Base URL for join links and QR codes. Derived from the request when empty. |
| `TEST_DATABASE_URL` | Tests only | Overrides the test database (must be local and contain `test`). |

## Deploying to Vercel with Neon

1. Push the repository to GitHub and import it in Vercel.
2. In **Storage**, add **Neon Postgres** from the Marketplace and connect it to the project. This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct).
3. Add `AUTH_SECRET`, `EMAIL_SERVER` and `EMAIL_FROM` (any SMTP provider works, e.g. Resend, Postmark or SES). Optionally add `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` with the redirect URI `https://<your-domain>/api/auth/callback/google`.
4. Set **Build Command** to `npm run db:migrate && npm run build` so migrations run on every deploy.
5. Deploy. Optionally seed a preview database once with `DATABASE_URL=<neon-url> npm run db:seed`.

SSE runs on the default Node.js runtime with Fluid Compute. Each stream closes itself after about 280 seconds, before the function's 300-second `maxDuration`, and the browser reconnects within two seconds, so long sessions stay live. Every Vercel instance keeps one `LISTEN` connection and fans updates out to its own SSE clients. That means updates reach every attendee no matter which instance they're connected to.

**Self-hosting:** run `npm run build && npm start` behind any reverse proxy that doesn't buffer `text/event-stream`. Responses send `X-Accel-Buffering: no` for nginx.

## Project structure

```
src/
  app/                         Routes (App Router)
    page.tsx                   Landing page with the join-code form
    e/[code]/                  Attendee experience
    signin/                    Host sign-in and "check your email"
    host/(console)/            Host dashboard and event control view
    host/(presenter)/          Full-screen presenter view (no app chrome)
    api/live/[code]/           Public SSE stream
    api/host/events/[eventId]/ Host SSE stream and CSV export
    api/auth/[...nextauth]/    Auth.js
  auth.ts                      Auth.js configuration
  config.ts                    Brand name, limits, rate limits, realtime timings
  db/                          Drizzle schema, client and migrator
  lib/                         Pure, client-safe logic: results math, validation, CSV, join codes…
  server/                      Server-only domain logic (events, polls, votes, questions, export)
    actions/                   Server Actions: auth, validate with Zod, call domain logic
    realtime/                  LISTEN/NOTIFY hub, SSE response, notify helper
  components/                  UI: ui/ primitives, attendee/, host/, presenter/, results/
drizzle/                       Generated SQL migrations
scripts/                       migrate, seed, env:init
tests/                         Vitest global setup, test-DB guard, factories
e2e/                           Playwright specs and helpers
docs/                          Screenshots
```

`AGENTS.md` is generated by `next dev` and points AI coding agents at the bundled Next.js docs.

## How it works

- **Writes:** every mutation runs in a transaction and calls `pg_notify('lp_event_changed', eventId)`, which is delivered only if the transaction commits.
- **Fan-out:** `src/server/realtime/hub.ts` debounces notifications for each event (150 ms by default). It then builds one snapshot per audience, `host` or `public`, and pushes it to every subscriber on that instance. A burst of 500 votes costs a handful of queries, not 500 × subscribers.
- **Snapshots** (`src/server/snapshot.ts`) are built in a `REPEATABLE READ` transaction and stamped with a version from a Postgres sequence. Clients ignore any snapshot older than the one they already have.
- **One vote per attendee:** a unique index on `poll_responses (poll_id, participant_id)`. Concurrent duplicates serialize on the index and exactly one succeeds. Totals are always `COUNT(*)`, so no counters can drift.
- **Attendee identity:** a random token in an httpOnly cookie. The database stores only its SHA-256 hash, scoped to the event.

## Customizing

- **Branding:** change the tokens in `src/app/globals.css` (`:root`, dark mode, and `.theme-presenter` for the projector). `--primary` is the brand accent used for charts, focus and live states; `--ink` colors the primary buttons. Fonts are set in `src/app/layout.tsx`. Change the product name in `site` in `src/config.ts`, and the logo in `src/components/brand.tsx` and `LogoMark` in `src/components/icons.tsx`.
- **Limits and rate limits:** see `limits` and `questionRateLimits` in `src/config.ts`, such as question length, options per poll and questions per minute.
- **Adding a poll type:**
  1. Add it to `pollTypes` in `src/lib/poll-types.ts`, then run `npm run db:generate` and `npm run db:migrate` (the Postgres enum changes).
  2. Add an answer shape to `voteAnswerSchema` in `src/lib/validation.ts` and handle it in `src/server/votes.ts`.
  3. Add a result builder in `src/lib/results.ts` and use it in `loadPollViews` (`src/server/snapshot.ts`).
  4. Add a ballot in `src/components/attendee/vote-form.tsx` and a visualization in `src/components/results/poll-results.tsx`.
- **Auth providers:** add any Auth.js provider to `providers` in `src/auth.ts`, with a button in `src/components/auth/sign-in-forms.tsx`.
- **Email:** the template is in `src/server/email/magic-link.ts`.
- **Moderation workflow:** question flags live in `src/server/questions.ts`. To review questions before they appear, insert them with `isHidden: true` and let the host "Show" them.
- **Presenter layout:** see `src/components/presenter/presenter-view.tsx`. Keyboard shortcuts: `A` auto, `P` poll, `Q` Q&A, `F` full screen.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint / route type generation + `tsc` |
| `npm test` / `test:watch` | Vitest unit and integration tests |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run db:generate` | Generate a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset and load demo data (re-runnable) |
| `npm run db:studio` | Drizzle Studio |
| `npm run env:init` | Create `.env` with a fresh `AUTH_SECRET` |

## License

Commercial license — see [LICENSE.md](LICENSE.md). Not for redistribution or resale as source code.
