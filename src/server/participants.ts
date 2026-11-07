import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { participants, pollResponses, questionUpvotes } from "@/db/schema";
import { notifyEventChanged } from "./realtime/notify";

export type Participant = typeof participants.$inferSelect;

/** Cookie tokens are stored hashed, so a database leak can't be used to impersonate attendees. */
export function hashAttendeeToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates the attendee for this browser, or updates their display name if they rejoin. */
export async function joinEvent(eventId: string, tokenHash: string, displayName: string | null): Promise<Participant> {
  return db.transaction(async (tx) => {
    const [participant] = await tx
      .insert(participants)
      .values({ eventId, tokenHash, displayName })
      .onConflictDoUpdate({ target: [participants.eventId, participants.tokenHash], set: { displayName } })
      .returning();
    await notifyEventChanged(tx, eventId);
    return participant;
  });
}

export async function findParticipant(eventId: string, tokenHash: string): Promise<Participant | null> {
  const [participant] = await db
    .select()
    .from(participants)
    .where(and(eq(participants.eventId, eventId), eq(participants.tokenHash, tokenHash)));
  return participant ?? null;
}

export type AttendeeState = {
  votedPollIds: string[];
  upvotedQuestionIds: string[];
};

/** What this attendee has already done, so the UI can show results instead of a ballot. */
export async function getAttendeeState(participantId: string): Promise<AttendeeState> {
  const [voted, upvoted] = await Promise.all([
    db.select({ pollId: pollResponses.pollId }).from(pollResponses).where(eq(pollResponses.participantId, participantId)),
    db
      .select({ questionId: questionUpvotes.questionId })
      .from(questionUpvotes)
      .where(eq(questionUpvotes.participantId, participantId)),
  ]);
  return {
    votedPollIds: voted.map((row) => row.pollId),
    upvotedQuestionIds: upvoted.map((row) => row.questionId),
  };
}
