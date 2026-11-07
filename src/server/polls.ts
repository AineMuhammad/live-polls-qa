import { and, eq, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { events, pollOptions, polls } from "@/db/schema";
import { AppError, isUniqueViolation } from "@/lib/errors";
import type { PollInput } from "@/lib/validation";
import { notifyEventChanged } from "./realtime/notify";

type Poll = typeof polls.$inferSelect;

async function requireHostPoll(tx: Tx, hostId: string, pollId: string): Promise<Poll> {
  const [row] = await tx
    .select({ poll: polls })
    .from(polls)
    .innerJoin(events, eq(events.id, polls.eventId))
    .where(and(eq(polls.id, pollId), eq(events.hostId, hostId)));
  if (!row) throw new AppError("NOT_FOUND", "Poll not found");
  return row.poll;
}

async function insertOptions(tx: Tx, pollId: string, labels: string[]): Promise<void> {
  if (labels.length === 0) return;
  await tx.insert(pollOptions).values(labels.map((label, position) => ({ pollId, label, position })));
}

export async function createPoll(hostId: string, eventId: string, input: PollInput): Promise<Poll> {
  return db.transaction(async (tx) => {
    const [event] = await tx
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.hostId, hostId)))
      .for("update");
    if (!event) throw new AppError("NOT_FOUND", "Event not found");

    const [{ next }] = await tx
      .select({ next: sql<number>`coalesce(max(${polls.position}), 0)::int + 1` })
      .from(polls)
      .where(eq(polls.eventId, eventId));

    const [poll] = await tx
      .insert(polls)
      .values({ eventId, question: input.question, type: input.type, position: next })
      .returning();
    await insertOptions(tx, poll.id, input.options);
    await notifyEventChanged(tx, eventId);
    return poll;
  });
}

/** Only drafts can be edited: changing a live poll's options would corrupt its results. */
export async function updatePoll(hostId: string, pollId: string, input: PollInput): Promise<void> {
  await db.transaction(async (tx) => {
    const poll = await requireHostPoll(tx, hostId, pollId);
    if (poll.status !== "draft") throw new AppError("POLL_LOCKED", "Only draft polls can be edited");

    await tx.update(polls).set({ question: input.question, type: input.type }).where(eq(polls.id, pollId));
    await tx.delete(pollOptions).where(eq(pollOptions.pollId, pollId));
    await insertOptions(tx, pollId, input.options);
    await notifyEventChanged(tx, poll.eventId);
  });
}

export async function deletePoll(hostId: string, pollId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const poll = await requireHostPoll(tx, hostId, pollId);
    await tx.delete(polls).where(eq(polls.id, pollId));
    await notifyEventChanged(tx, poll.eventId);
  });
}

/** Opens a poll and closes whichever poll was live before: an event has one active poll at a time. */
export async function openPoll(hostId: string, pollId: string): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const poll = await requireHostPoll(tx, hostId, pollId);
      const now = new Date();
      await tx
        .update(polls)
        .set({ status: "closed", closedAt: now })
        .where(and(eq(polls.eventId, poll.eventId), eq(polls.status, "open"), ne(polls.id, pollId)));
      await tx.update(polls).set({ status: "open", openedAt: now, closedAt: null }).where(eq(polls.id, pollId));
      await notifyEventChanged(tx, poll.eventId);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("VALIDATION", "Another poll was opened at the same moment. Please try again.");
    }
    throw error;
  }
}

export async function closePoll(hostId: string, pollId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const poll = await requireHostPoll(tx, hostId, pollId);
    await tx
      .update(polls)
      .set({ status: "closed", closedAt: new Date() })
      .where(and(eq(polls.id, pollId), eq(polls.status, "open")));
    await notifyEventChanged(tx, poll.eventId);
  });
}
