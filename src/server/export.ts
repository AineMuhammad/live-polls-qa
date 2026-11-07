import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { polls } from "@/db/schema";
import { toCsv, type CsvValue } from "@/lib/csv";
import { pollTypeLabels } from "@/lib/poll-types";
import type { PollView, QuestionView } from "@/lib/snapshot-types";
import { getHostEvent } from "./events";
import { loadPollViews, loadQuestions } from "./snapshot";

export const exportKinds = ["results", "questions"] as const;
export type ExportKind = (typeof exportKinds)[number];

function pollResultRows(poll: PollView): CsvValue[][] {
  const base = [poll.position, poll.question, pollTypeLabels[poll.type], poll.status];
  const { results } = poll;

  if (results.kind === "choice") {
    if (results.options.length === 0) return [[...base, "", 0, "", results.totalResponses]];
    return results.options.map((option) => [
      ...base,
      option.label,
      option.count,
      `${option.percent}%`,
      results.totalResponses,
    ]);
  }
  if (results.kind === "word_cloud") {
    if (results.words.length === 0) return [[...base, "", 0, "", results.totalResponses]];
    return results.words.map((word) => [
      ...base,
      word.text,
      word.count,
      `${Math.round((word.count / results.totalResponses) * 100)}%`,
      results.totalResponses,
    ]);
  }
  return [
    ...results.distribution.map((entry) => [
      ...base,
      `${entry.value} / 5`,
      entry.count,
      `${entry.percent}%`,
      results.totalResponses,
    ]),
    [...base, "Average", results.average ?? "", "", results.totalResponses],
  ];
}

function buildResultsCsv(pollViews: PollView[]): string {
  return toCsv(
    ["Poll #", "Question", "Type", "Status", "Answer", "Votes", "Percent", "Total responses"],
    pollViews.flatMap(pollResultRows),
  );
}

function buildQuestionsCsv(questionViews: QuestionView[]): string {
  return toCsv(
    ["Question", "Asked by", "Upvotes", "Answered", "Pinned", "Hidden", "Asked at (UTC)"],
    questionViews.map((question) => [
      question.body,
      question.authorName ?? "Anonymous",
      question.upvotes,
      question.isAnswered,
      question.isPinned,
      question.isHidden,
      question.createdAt,
    ]),
  );
}

/** Builds a CSV export for the host's own event. Includes every answer and hidden questions. */
export async function exportEventCsv(
  hostId: string,
  eventId: string,
  kind: ExportKind,
): Promise<{ filename: string; csv: string }> {
  const event = await getHostEvent(hostId, eventId);
  const slug = `${event.code.toLowerCase()}-${kind}`;

  if (kind === "results") {
    const pollRows = await db.select().from(polls).where(eq(polls.eventId, eventId)).orderBy(asc(polls.position));
    const views = await loadPollViews(db, pollRows, Number.POSITIVE_INFINITY);
    return { filename: `${slug}.csv`, csv: buildResultsCsv(views) };
  }

  const questionViews = await loadQuestions(db, eventId, { includeHidden: true });
  return { filename: `${slug}.csv`, csv: buildQuestionsCsv(questionViews) };
}
