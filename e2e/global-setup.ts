import postgres from "postgres";
import { runMigrations } from "../src/db/migrate";
import { testDatabaseUrl } from "../tests/test-database";
import { mailpitUrl } from "./helpers/mailpit";

/** Fresh, migrated test database and a reachable Mailpit before any spec runs. */
export default async function globalSetup(): Promise<void> {
  const url = testDatabaseUrl();
  await runMigrations(url);

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`
      truncate table
        question_upvotes, questions, poll_response_choices, poll_responses, poll_options, polls,
        participants, events, rate_limits, sessions, accounts, verification_tokens, users
      restart identity cascade
    `;
  } finally {
    await sql.end();
  }

  const mailpit = await fetch(`${mailpitUrl()}/api/v1/info`).catch(() => null);
  if (!mailpit?.ok) {
    throw new Error(`Mailpit is not reachable at ${mailpitUrl()}. Start it with: docker compose up -d`);
  }
}
