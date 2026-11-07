# Decisions

Choices made where the brief left room, and why.

## Platform

- **Next.js 16.4 with Cache Components and Partial Prefetching on.** These are the framework defaults for new apps. Every page that reads cookies or the database sits behind a `loading.tsx` or `<Suspense>` boundary, so each route still serves an instant static shell.
- **Node.js runtime only.** SSE does not need the Edge runtime, and Cache Components doesn't support it anyway.
- **`postgres.js` driver.** It works with local Postgres, CI and Neon's pooled connection string. It also supports `LISTEN`, which the Neon serverless HTTP driver does not.
- **Geist Sans and Geist Mono**, self-hosted from the `geist` npm package via `next/font/local`. There's no network fetch at build time, and swapping fonts is a one-line change in `src/app/layout.tsx`.
- **TypeScript 5.9.** TypeScript 7 (the native compiler) is out, but the Next.js 16.4 template still targets 5.x.

## Realtime

- **Postgres `LISTEN/NOTIFY` fans out SSE updates.** The brief ruled out a separate realtime service. An in-memory emitter would break as soon as Vercel runs more than one instance. Notifications are sent inside the write's transaction, so they fire only on commit.
- **Full snapshots, not diffs.** Each push carries the complete live state for that audience (a few KB). Clients can't drift out of sync, reconnects need no catch-up logic, and the hub coalesces bursts with a 150 ms debounce.
- **Two audiences.** `host` sees every poll plus hidden questions. `public` sees only the open poll and visible questions. The presenter uses the host stream but filters hidden questions on the client.
- **Streams close after about 280 s.** This stays under Vercel's 300 s `maxDuration`, and `EventSource` reconnects automatically (a `retry: 2000` hint is sent).
- **Host actions return the fresh snapshot.** The control view updates instantly even if the SSE push is delayed. Snapshot versions come from a sequence, so a late, older snapshot never overwrites a newer one.

## Data and integrity

- **One open poll per event**, enforced by a partial unique index. Opening a poll closes the current one. This mirrors how live polling tools present one question at a time and keeps the attendee and projector views simple.
- **Tallies are always `COUNT(*)` at read time.** There are no counter columns, so concurrent votes can't lose updates.
- **Votes take a `FOR SHARE` lock on the poll row**, so a vote and a "close poll" can't interleave.
- **Only draft polls can be edited.** Editing the options of a poll that has votes would corrupt its results. Closed polls can be reopened, and earlier votes are kept.
- **Multiple-choice percentages are the share of respondents** who picked each option, so they can add up to more than 100%. Single-choice and rating percentages use the largest-remainder method so they always add up to exactly 100.
- **Word-cloud answers** are trimmed, whitespace-collapsed, capped at 40 characters and grouped case-insensitively. One answer per attendee per poll, like every poll type.
- **Deleting an event** cascades to everything. Connected attendees get an "event has ended" notice.

## Attendees

- **Identity is a random token in an httpOnly cookie, stored hashed and scoped per event.** No account is needed, and a database leak can't be replayed. Clearing cookies creates a new attendee. That's an inherent limit of account-free voting, documented here rather than "solved" with fingerprinting.
- **Attendees see poll results after they vote**, and they update live. Snapshots are public, so a determined attendee could read results before voting with dev tools. That's acceptable for audience polling.
- **The attendee view switches to the poll tab when the host opens a new poll.** A half-typed question is kept.
- **Attendees can upvote their own question** and toggle upvotes off. Hidden questions can't be upvoted.

## Rate limiting

- **Fixed-window counters in a Postgres table, using one atomic upsert.** This works across instances with no Redis. The defaults are **3 questions per minute per attendee** and **60 per minute per IP**. The per-IP limit is generous because a whole venue often shares one Wi-Fi address. Both are in `src/config.ts`.
- **Votes and upvotes aren't rate-limited.** The one-per-attendee constraints already bound them.
- **Rate-limit rows are not pruned automatically.** Each row is tiny and is reused per key. For very large deployments, add a scheduled `DELETE FROM rate_limits WHERE window_started_at < now() - interval '1 day'`.

## Auth

- **Database sessions**, not JWTs, so sessions can be revoked by deleting rows.
- **Magic links expire after 15 minutes.** Without `EMAIL_SERVER`, development prints the link to the console. Production refuses to start a sign-in without SMTP.
- **SMTP via Nodemailer** rather than a vendor SDK, so any provider works (Resend, Postmark, SES and Mailpit all offer SMTP).
- **Google is optional** and its button appears only when it's configured. `allowDangerousEmailAccountLinking` is on for Google, because Google verifies email ownership and hosts expect "same email, same account".
- **Other hosts' events return 404, not 403**, so event ids don't leak.
- **The presenter view requires the host to be signed in**, so hidden questions and draft polls can't be reached by guessing a URL. Sign in on the projector machine, or open the view from the host's laptop.

## Testing

- **Integration tests use a real Postgres.** The concurrency guarantees live in the database, so mocks would prove nothing. Test files run one at a time against one guarded test database.
- **e2e tests use the real magic-link flow:** Playwright submits the form, reads the email from Mailpit's API and opens the link. CI runs Mailpit as a service container.
- **e2e runs against a production build** (`next build && next start`) for realistic timing and caching.

## Tooling

- **`npm run env:init` instead of `npx auth secret`.** The `auth` package on npm now belongs to a different library and prints a `BETTER_AUTH_SECRET`.
- **Database migrations run in the Vercel build command** (`npm run db:migrate && npm run build`). The kit doesn't add any hidden lifecycle scripts.

## Design

- **Restrained, editorial look.** Near-black "ink" primary buttons, hairline borders and soft layered shadows. The brand color is kept for meaning: results, focus rings, links, and live or selected states. Rebranding means changing `--primary` (accent) and `--ink` (buttons) in `globals.css`.
- **The leading answer is emphasized** in every results chart, with a full-strength bar and bold label, so the room reads the result at a glance.
- **Lettered answer choices (A, B, C…)** make options easy to refer to aloud ("most of you picked B"). Each native radio or checkbox covers its whole card, so taps, keyboard and focus behave natively, and its accessible name is just the option text.
- **Native `<dialog>` for New event and Event settings**, which gives focus trapping and Esc to close without a dependency.
- **The presenter view and sign-in brand panel are always dark**, with a faint grid and glow, for a polished, projector-friendly stage.
