import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { pollOptions, pollResponseChoices, pollResponses, polls } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { cleanWordCloudAnswer } from "@/lib/results";
import type { VoteAnswer } from "@/lib/validation";
import { notifyEventChanged } from "./realtime/notify";

export type CastVoteInput = {
  eventId: string;
  participantId: string;
  pollId: string;
  answer: VoteAnswer;
};

/**
 * Records one attendee's answer to a poll.
 *
 * The one-vote rule lives in the database: a unique index on (poll_id, participant_id).
 * Concurrent duplicate submissions serialize on that index, exactly one insert wins and the
 * rest get ALREADY_VOTED. Totals are computed with COUNT(*) at read time, so concurrent votes
 * can never lose an increment.
 */
export async function castVote({ eventId, participantId, pollId, answer }: CastVoteInput): Promise<void> {
  await db.transaction(async (tx) => {
    // FOR SHARE blocks a concurrent "close poll" until this vote commits, and vice versa.
    const [poll] = await tx
      .select({ type: polls.type, status: polls.status })
      .from(polls)
      .where(and(eq(polls.id, pollId), eq(polls.eventId, eventId)))
      .for("share");

    if (!poll) throw new AppError("NOT_FOUND", "Poll not found");
    if (poll.status !== "open") throw new AppError("POLL_NOT_OPEN", "This poll is closed");
    if (poll.type !== answer.type) throw new AppError("VALIDATION", "That answer doesn't match this poll");

    const optionIds =
      answer.type === "single_choice" ? [answer.optionId] : answer.type === "multiple_choice" ? answer.optionIds : [];

    if (optionIds.length > 0) {
      const validIds = new Set(
        (await tx.select({ id: pollOptions.id }).from(pollOptions).where(eq(pollOptions.pollId, pollId))).map(
          (option) => option.id,
        ),
      );
      if (!optionIds.every((id) => validIds.has(id))) {
        throw new AppError("VALIDATION", "That option isn't part of this poll");
      }
    }

    const [response] = await tx
      .insert(pollResponses)
      .values({
        pollId,
        participantId,
        text: answer.type === "word_cloud" ? cleanWordCloudAnswer(answer.text) : null,
        rating: answer.type === "rating" ? answer.rating : null,
      })
      .onConflictDoNothing({ target: [pollResponses.pollId, pollResponses.participantId] })
      .returning({ id: pollResponses.id });

    if (!response) throw new AppError("ALREADY_VOTED", "You've already answered this poll");

    if (optionIds.length > 0) {
      await tx.insert(pollResponseChoices).values(optionIds.map((optionId) => ({ responseId: response.id, optionId })));
    }
    await notifyEventChanged(tx, eventId);
  });
}
