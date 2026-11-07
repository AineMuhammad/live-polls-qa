import { and, asc, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { limits } from "@/config";
import { db as defaultDb, type Queryable } from "@/db";
import {
  events,
  participants,
  pollOptions,
  pollResponseChoices,
  pollResponses,
  polls,
  questions,
  questionUpvotes,
} from "@/db/schema";
import { buildChoiceResult, buildRatingResult, buildWordCloudResult, MAX_WORD_CLOUD_WORDS, type PollResult } from "@/lib/results";
import type { Audience, EventSnapshot, PollView, QuestionView } from "@/lib/snapshot-types";

type PollRow = typeof polls.$inferSelect;

/**
 * Builds the live state of an event for one audience, or null if the event no longer exists.
 * Runs in a REPEATABLE READ transaction so every count reflects the same moment in time.
 */
export async function buildSnapshot(
  eventId: string,
  audience: Audience,
  database = defaultDb,
): Promise<EventSnapshot | null> {
  return database.transaction(
    async (tx) => {
      const [{ version }] = await tx.execute<{ version: string }>(sql`select nextval('snapshot_version') as version`);

      const [event] = await tx.select().from(events).where(eq(events.id, eventId));
      if (!event) return null;

      const pollRows = await tx
        .select()
        .from(polls)
        .where(audience === "host" ? eq(polls.eventId, eventId) : and(eq(polls.eventId, eventId), eq(polls.status, "open")))
        .orderBy(asc(polls.position));

      const [pollViews, questionViews, [{ participantCount }]] = await Promise.all([
        loadPollViews(tx, pollRows),
        loadQuestions(tx, eventId, { includeHidden: audience === "host", limit: limits.questionsInSnapshot }),
        tx.select({ participantCount: count() }).from(participants).where(eq(participants.eventId, eventId)),
      ]);

      return {
        version: Number(version),
        audience,
        event: {
          id: event.id,
          code: event.code,
          title: event.title,
          description: event.description,
          qaEnabled: event.qaEnabled,
        },
        participantCount,
        activePoll: pollViews.find((poll) => poll.status === "open") ?? null,
        polls: audience === "host" ? pollViews : [],
        questions: questionViews,
      };
    },
    { isolationLevel: "repeatable read" },
  );
}

/** Loads options and aggregated results for the given polls with a fixed number of queries. */
export async function loadPollViews(
  tx: Queryable,
  pollRows: PollRow[],
  wordLimit: number = MAX_WORD_CLOUD_WORDS,
): Promise<PollView[]> {
  if (pollRows.length === 0) return [];
  const pollIds = pollRows.map((poll) => poll.id);

  const [optionRows, responseCounts, choiceCounts, wordRows, ratingRows] = await Promise.all([
    tx
      .select({ id: pollOptions.id, pollId: pollOptions.pollId, label: pollOptions.label })
      .from(pollOptions)
      .where(inArray(pollOptions.pollId, pollIds))
      .orderBy(asc(pollOptions.position)),
    tx
      .select({ pollId: pollResponses.pollId, total: count() })
      .from(pollResponses)
      .where(inArray(pollResponses.pollId, pollIds))
      .groupBy(pollResponses.pollId),
    tx
      .select({ optionId: pollResponseChoices.optionId, total: count() })
      .from(pollResponseChoices)
      .innerJoin(pollOptions, eq(pollOptions.id, pollResponseChoices.optionId))
      .where(inArray(pollOptions.pollId, pollIds))
      .groupBy(pollResponseChoices.optionId),
    tx
      .select({ pollId: pollResponses.pollId, text: pollResponses.text, total: count() })
      .from(pollResponses)
      .where(and(inArray(pollResponses.pollId, pollIds), isNotNull(pollResponses.text)))
      .groupBy(pollResponses.pollId, pollResponses.text),
    tx
      .select({ pollId: pollResponses.pollId, rating: pollResponses.rating, total: count() })
      .from(pollResponses)
      .where(and(inArray(pollResponses.pollId, pollIds), isNotNull(pollResponses.rating)))
      .groupBy(pollResponses.pollId, pollResponses.rating),
  ]);

  const totals = new Map(responseCounts.map((row) => [row.pollId, row.total]));
  const choiceTotals = new Map(choiceCounts.map((row) => [row.optionId, row.total]));

  return pollRows.map((poll) => {
    const options = optionRows.filter((option) => option.pollId === poll.id).map(({ id, label }) => ({ id, label }));
    const totalResponses = totals.get(poll.id) ?? 0;

    let results: PollResult;
    if (poll.type === "word_cloud") {
      const answers = wordRows
        .filter((row) => row.pollId === poll.id)
        .map((row) => ({ text: row.text ?? "", count: row.total }));
      results = buildWordCloudResult(answers, totalResponses, wordLimit);
    } else if (poll.type === "rating") {
      results = buildRatingResult(
        ratingRows
          .filter((row) => row.pollId === poll.id)
          .map((row) => ({ rating: row.rating ?? 0, count: row.total })),
      );
    } else {
      results = buildChoiceResult(
        options,
        choiceTotals,
        totalResponses,
        poll.type === "single_choice" ? "single" : "multiple",
      );
    }

    return {
      id: poll.id,
      question: poll.question,
      type: poll.type,
      status: poll.status,
      position: poll.position,
      openedAt: poll.openedAt?.toISOString() ?? null,
      options,
      results,
    };
  });
}

export async function loadQuestions(
  tx: Queryable,
  eventId: string,
  { includeHidden, limit }: { includeHidden: boolean; limit?: number },
): Promise<QuestionView[]> {
  const query = tx
    .select({
      id: questions.id,
      body: questions.body,
      authorName: questions.authorName,
      isAnswered: questions.isAnswered,
      isPinned: questions.isPinned,
      isHidden: questions.isHidden,
      createdAt: questions.createdAt,
      upvotes: count(questionUpvotes.participantId),
    })
    .from(questions)
    .leftJoin(questionUpvotes, eq(questionUpvotes.questionId, questions.id))
    .where(includeHidden ? eq(questions.eventId, eventId) : and(eq(questions.eventId, eventId), eq(questions.isHidden, false)))
    .groupBy(questions.id)
    .orderBy(desc(questions.createdAt));

  const rows = limit ? await query.limit(limit) : await query;
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}
