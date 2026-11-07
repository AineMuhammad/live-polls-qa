import { and, count, eq } from "drizzle-orm";
import { questionRateLimits } from "@/config";
import { db } from "@/db";
import { events, participants, questions, questionUpvotes } from "@/db/schema";
import { AppError } from "@/lib/errors";
import type { QuestionModeration } from "@/lib/validation";
import { consumeRateLimit } from "./rate-limit";
import { notifyEventChanged } from "./realtime/notify";

export type SubmitQuestionInput = {
  eventId: string;
  participantId: string;
  /** Client IP when known; used for a second, venue-friendly rate limit. */
  ip: string | null;
  body: string;
  anonymous: boolean;
};

export async function submitQuestion(input: SubmitQuestionInput): Promise<{ id: string }> {
  const [row] = await db
    .select({ qaEnabled: events.qaEnabled, displayName: participants.displayName })
    .from(participants)
    .innerJoin(events, eq(events.id, participants.eventId))
    .where(and(eq(participants.id, input.participantId), eq(participants.eventId, input.eventId)));

  if (!row) throw new AppError("NOT_JOINED", "Join the event before asking a question");
  if (!row.qaEnabled) throw new AppError("QA_CLOSED", "The host has closed questions for this event");

  const { perParticipant, perIp } = questionRateLimits;
  const checks = [
    consumeRateLimit(db, `question:participant:${input.participantId}`, perParticipant.limit, perParticipant.windowSeconds),
  ];
  if (input.ip) checks.push(consumeRateLimit(db, `question:ip:${input.ip}`, perIp.limit, perIp.windowSeconds));
  const results = await Promise.all(checks);
  const blocked = results.find((result) => !result.allowed);
  if (blocked) {
    throw new AppError(
      "RATE_LIMITED",
      `You're asking questions too quickly. Try again in ${blocked.retryAfterSeconds} second${blocked.retryAfterSeconds === 1 ? "" : "s"}.`,
    );
  }

  return db.transaction(async (tx) => {
    const [question] = await tx
      .insert(questions)
      .values({
        eventId: input.eventId,
        participantId: input.participantId,
        authorName: input.anonymous ? null : row.displayName,
        body: input.body,
      })
      .returning({ id: questions.id });
    await notifyEventChanged(tx, input.eventId);
    return question;
  });
}

/** Adds the attendee's upvote, or removes it if they already upvoted. */
export async function toggleUpvote(input: {
  eventId: string;
  participantId: string;
  questionId: string;
}): Promise<{ upvoted: boolean; upvotes: number }> {
  return db.transaction(async (tx) => {
    const [question] = await tx
      .select({ id: questions.id })
      .from(questions)
      .where(and(eq(questions.id, input.questionId), eq(questions.eventId, input.eventId), eq(questions.isHidden, false)));
    if (!question) throw new AppError("NOT_FOUND", "Question not found");

    const inserted = await tx
      .insert(questionUpvotes)
      .values({ questionId: input.questionId, participantId: input.participantId })
      .onConflictDoNothing()
      .returning({ questionId: questionUpvotes.questionId });

    if (inserted.length === 0) {
      await tx
        .delete(questionUpvotes)
        .where(
          and(eq(questionUpvotes.questionId, input.questionId), eq(questionUpvotes.participantId, input.participantId)),
        );
    }
    const [{ upvotes }] = await tx
      .select({ upvotes: count() })
      .from(questionUpvotes)
      .where(eq(questionUpvotes.questionId, input.questionId));
    await notifyEventChanged(tx, input.eventId);
    return { upvoted: inserted.length > 0, upvotes };
  });
}

export async function moderateQuestion(hostId: string, questionId: string, flags: QuestionModeration): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ eventId: questions.eventId })
      .from(questions)
      .innerJoin(events, eq(events.id, questions.eventId))
      .where(and(eq(questions.id, questionId), eq(events.hostId, hostId)));
    if (!row) throw new AppError("NOT_FOUND", "Question not found");

    await tx.update(questions).set(flags).where(eq(questions.id, questionId));
    await notifyEventChanged(tx, row.eventId);
  });
}
