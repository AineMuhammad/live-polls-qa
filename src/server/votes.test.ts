import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";
import { closeDb, db } from "@/db";
import { pollResponses } from "@/db/schema";
import { AppError } from "@/lib/errors";
import type { ChoiceResult, RatingResult, WordCloudResult } from "@/lib/results";
import { createHostWithEvent, createParticipants, createPollFor, resetDatabase } from "../../tests/helpers/factories";
import { closePoll, openPoll } from "./polls";
import { buildSnapshot } from "./snapshot";
import { castVote } from "./votes";

async function openPollSetup(type: Parameters<typeof createPollFor>[2] = {}) {
  const { host, event } = await createHostWithEvent();
  const poll = await createPollFor(host.id, event.id, type);
  await openPoll(host.id, poll.id);
  const snapshot = await buildSnapshot(event.id, "host");
  const options = snapshot!.polls[0].options;
  return { host, event, poll, options };
}

async function activeResults<T>(eventId: string): Promise<T> {
  const snapshot = await buildSnapshot(eventId, "public");
  return snapshot!.activePoll!.results as T;
}

function expectAppError(code: string) {
  return expect.objectContaining({ name: "AppError", code });
}

beforeEach(resetDatabase);
afterAll(closeDb);

describe("castVote", () => {
  it("counts many simultaneous votes exactly", async () => {
    const { event, poll, options } = await openPollSetup();
    const voters = await createParticipants(event.id, 300);
    const [red, green, blue] = options;

    // Deterministic split: 150 red, 100 green, 50 blue, all fired at once.
    const choiceFor = (index: number) => (index < 150 ? red : index < 250 ? green : blue);
    const outcomes = await Promise.allSettled(
      voters.map((voter, index) =>
        castVote({
          eventId: event.id,
          participantId: voter.id,
          pollId: poll.id,
          answer: { type: "single_choice", optionId: choiceFor(index).id },
        }),
      ),
    );

    expect(outcomes.filter((outcome) => outcome.status === "rejected")).toEqual([]);

    const results = await activeResults<ChoiceResult>(event.id);
    expect(results.totalResponses).toBe(300);
    expect(results.options.map((option) => option.count)).toEqual([150, 100, 50]);
    expect(results.options.map((option) => option.percent)).toEqual([50, 33, 17]);
  });

  it("accepts exactly one of many simultaneous votes from the same attendee", async () => {
    const { event, poll, options } = await openPollSetup();
    const [voter] = await createParticipants(event.id, 1);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 25 }, (_, index) =>
        castVote({
          eventId: event.id,
          participantId: voter.id,
          pollId: poll.id,
          answer: { type: "single_choice", optionId: options[index % options.length].id },
        }),
      ),
    );

    const fulfilled = outcomes.filter((outcome) => outcome.status === "fulfilled");
    const rejected = outcomes.filter((outcome) => outcome.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(24);
    for (const outcome of rejected) {
      expect(outcome.reason).toBeInstanceOf(AppError);
      expect((outcome.reason as AppError).code).toBe("ALREADY_VOTED");
    }

    const [{ total }] = await db
      .select({ total: count() })
      .from(pollResponses)
      .where(eq(pollResponses.pollId, poll.id));
    expect(total).toBe(1);
  });

  it("rejects a second vote submitted later", async () => {
    const { event, poll, options } = await openPollSetup();
    const [voter] = await createParticipants(event.id, 1);
    const vote = (optionId: string) =>
      castVote({ eventId: event.id, participantId: voter.id, pollId: poll.id, answer: { type: "single_choice", optionId } });

    await vote(options[0].id);
    await expect(vote(options[1].id)).rejects.toEqual(expectAppError("ALREADY_VOTED"));

    const results = await activeResults<ChoiceResult>(event.id);
    expect(results.options.map((option) => option.count)).toEqual([1, 0, 0]);
  });

  it("enforces one vote per attendee in the database itself, not only in castVote", async () => {
    const { event, poll } = await openPollSetup();
    const [voter] = await createParticipants(event.id, 1);
    await db.insert(pollResponses).values({ pollId: poll.id, participantId: voter.id });

    await expect(db.insert(pollResponses).values({ pollId: poll.id, participantId: voter.id })).rejects.toThrow();
  });

  it("tallies concurrent multiple-choice ballots per option and per respondent", async () => {
    const { event, poll, options } = await openPollSetup({ type: "multiple_choice" });
    const voters = await createParticipants(event.id, 120);
    const [a, b, c] = options;

    await Promise.all(
      voters.map((voter, index) =>
        castVote({
          eventId: event.id,
          participantId: voter.id,
          pollId: poll.id,
          // Everyone picks A; even indexes also pick B; every third also picks C.
          answer: {
            type: "multiple_choice",
            optionIds: [a.id, ...(index % 2 === 0 ? [b.id] : []), ...(index % 3 === 0 ? [c.id] : [])],
          },
        }),
      ),
    );

    const results = await activeResults<ChoiceResult>(event.id);
    expect(results.totalResponses).toBe(120);
    expect(results.options.map((option) => option.count)).toEqual([120, 60, 40]);
    expect(results.options.map((option) => option.percent)).toEqual([100, 50, 33]);
  });

  it("aggregates concurrent word cloud answers case-insensitively", async () => {
    const { event, poll } = await openPollSetup({ type: "word_cloud", options: [] });
    const voters = await createParticipants(event.id, 40);
    const words = ["Inspiring", "inspiring ", "Fast", "  fast", "Fun"];

    await Promise.all(
      voters.map((voter, index) =>
        castVote({
          eventId: event.id,
          participantId: voter.id,
          pollId: poll.id,
          answer: { type: "word_cloud", text: words[index % words.length] },
        }),
      ),
    );

    const results = await activeResults<WordCloudResult>(event.id);
    expect(results.totalResponses).toBe(40);
    expect(results.words).toEqual([
      { text: "fast", count: 16 },
      { text: "inspiring", count: 16 },
      { text: "fun", count: 8 },
    ]);
  });

  it("computes concurrent rating averages and distribution", async () => {
    const { event, poll } = await openPollSetup({ type: "rating", options: [] });
    const voters = await createParticipants(event.id, 50);

    await Promise.all(
      voters.map((voter, index) =>
        castVote({
          eventId: event.id,
          participantId: voter.id,
          pollId: poll.id,
          answer: { type: "rating", rating: (index % 5) + 1 },
        }),
      ),
    );

    const results = await activeResults<RatingResult>(event.id);
    expect(results.totalResponses).toBe(50);
    expect(results.average).toBe(3);
    expect(results.distribution.map((entry) => entry.count)).toEqual([10, 10, 10, 10, 10]);
  });

  it("rejects votes on a closed or draft poll", async () => {
    const { host, event, poll, options } = await openPollSetup();
    const [voter] = await createParticipants(event.id, 1);
    await closePoll(host.id, poll.id);

    await expect(
      castVote({
        eventId: event.id,
        participantId: voter.id,
        pollId: poll.id,
        answer: { type: "single_choice", optionId: options[0].id },
      }),
    ).rejects.toEqual(expectAppError("POLL_NOT_OPEN"));

    const draft = await createPollFor(host.id, event.id);
    await expect(
      castVote({
        eventId: event.id,
        participantId: voter.id,
        pollId: draft.id,
        answer: { type: "single_choice", optionId: options[0].id },
      }),
    ).rejects.toEqual(expectAppError("POLL_NOT_OPEN"));
  });

  it("rejects options from another poll and answers of the wrong type", async () => {
    const { host, event, poll } = await openPollSetup();
    const [voter] = await createParticipants(event.id, 1);
    const other = await createPollFor(host.id, event.id);
    const otherSnapshot = await buildSnapshot(event.id, "host");
    const foreignOption = otherSnapshot!.polls.find((p) => p.id === other.id)!.options[0];

    await expect(
      castVote({
        eventId: event.id,
        participantId: voter.id,
        pollId: poll.id,
        answer: { type: "single_choice", optionId: foreignOption.id },
      }),
    ).rejects.toEqual(expectAppError("VALIDATION"));

    await expect(
      castVote({ eventId: event.id, participantId: voter.id, pollId: poll.id, answer: { type: "rating", rating: 4 } }),
    ).rejects.toEqual(expectAppError("VALIDATION"));
  });

  it("rejects a poll that belongs to a different event", async () => {
    const { poll, options } = await openPollSetup();
    const { event: otherEvent } = await createHostWithEvent("Other");
    const [outsider] = await createParticipants(otherEvent.id, 1);

    await expect(
      castVote({
        eventId: otherEvent.id,
        participantId: outsider.id,
        pollId: poll.id,
        answer: { type: "single_choice", optionId: options[0].id },
      }),
    ).rejects.toEqual(expectAppError("NOT_FOUND"));
  });
});
