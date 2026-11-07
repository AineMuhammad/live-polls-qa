import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { participants, users } from "@/db/schema";
import { createEvent } from "@/server/events";
import { createPoll } from "@/server/polls";
import type { PollInput } from "@/lib/validation";

/** Empties every table between tests. Only ever runs against the guarded test database. */
export async function resetDatabase(): Promise<void> {
  await db.execute(sql`
    truncate table
      question_upvotes, questions, poll_response_choices, poll_responses, poll_options, polls,
      participants, events, rate_limits, sessions, accounts, verification_tokens, users
    restart identity cascade
  `);
}

export async function createHost(email = `host-${randomUUID()}@example.com`) {
  const [user] = await db.insert(users).values({ email, name: "Test Host" }).returning();
  return user;
}

export async function createHostWithEvent(title = "Test event") {
  const host = await createHost();
  const event = await createEvent(host.id, { title, description: null });
  return { host, event };
}

export async function createParticipants(eventId: string, count: number) {
  if (count === 0) return [];
  return db
    .insert(participants)
    .values(
      Array.from({ length: count }, (_, index) => ({
        eventId,
        tokenHash: randomUUID(),
        displayName: index % 3 === 0 ? null : `Attendee ${index + 1}`,
      })),
    )
    .returning();
}

export async function createPollFor(hostId: string, eventId: string, input: Partial<PollInput> = {}) {
  const type = input.type ?? "single_choice";
  return createPoll(hostId, eventId, {
    question: input.question ?? "Which option?",
    type,
    options: input.options ?? (type === "single_choice" || type === "multiple_choice" ? ["Red", "Green", "Blue"] : []),
  });
}
