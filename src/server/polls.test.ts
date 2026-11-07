import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { closeDb, db } from "@/db";
import { polls } from "@/db/schema";
import { createHostWithEvent, createParticipants, createPollFor, resetDatabase } from "../../tests/helpers/factories";
import { closePoll, deletePoll, openPoll, updatePoll } from "./polls";
import { buildSnapshot } from "./snapshot";
import { castVote } from "./votes";

const expectAppError = (code: string) => expect.objectContaining({ name: "AppError", code });

const pollAt = (eventId: string, position: number) => and(eq(polls.eventId, eventId), eq(polls.position, position));

beforeEach(resetDatabase);
afterAll(closeDb);

describe("polls", () => {
  it("creates polls in order with their options", async () => {
    const { host, event } = await createHostWithEvent();
    await createPollFor(host.id, event.id, { question: "First?" });
    await createPollFor(host.id, event.id, { question: "Second?", type: "rating", options: [] });

    const snapshot = await buildSnapshot(event.id, "host");
    expect(snapshot!.polls.map((p) => [p.position, p.question, p.options.length])).toEqual([
      [1, "First?", 3],
      [2, "Second?", 0],
    ]);
    expect(snapshot!.activePoll).toBeNull();
  });

  it("keeps a single active poll: opening one closes the previous", async () => {
    const { host, event } = await createHostWithEvent();
    const first = await createPollFor(host.id, event.id);
    const second = await createPollFor(host.id, event.id);

    await openPoll(host.id, first.id);
    await openPoll(host.id, second.id);

    const snapshot = await buildSnapshot(event.id, "host");
    expect(snapshot!.polls.map((p) => p.status)).toEqual(["closed", "open"]);
    expect(snapshot!.activePoll?.id).toBe(second.id);
  });

  it("enforces one open poll per event in the database", async () => {
    const { host, event } = await createHostWithEvent();
    await createPollFor(host.id, event.id);
    await createPollFor(host.id, event.id);
    await db.update(polls).set({ status: "open" }).where(pollAt(event.id, 1));
    await expect(db.update(polls).set({ status: "open" }).where(pollAt(event.id, 2))).rejects.toThrow();
  });

  it("can reopen a closed poll and keeps earlier votes", async () => {
    const { host, event } = await createHostWithEvent();
    const poll = await createPollFor(host.id, event.id);
    await openPoll(host.id, poll.id);
    const [voter] = await createParticipants(event.id, 1);
    const option = (await buildSnapshot(event.id, "host"))!.polls[0].options[0];
    await castVote({ eventId: event.id, participantId: voter.id, pollId: poll.id, answer: { type: "single_choice", optionId: option.id } });

    await closePoll(host.id, poll.id);
    await openPoll(host.id, poll.id);

    const snapshot = await buildSnapshot(event.id, "public");
    expect(snapshot!.activePoll?.results.totalResponses).toBe(1);
  });

  it("edits drafts only", async () => {
    const { host, event } = await createHostWithEvent();
    const poll = await createPollFor(host.id, event.id);

    await updatePoll(host.id, poll.id, { question: "Edited?", type: "multiple_choice", options: ["X", "Y"] });
    let snapshot = await buildSnapshot(event.id, "host");
    expect(snapshot!.polls[0]).toMatchObject({ question: "Edited?", type: "multiple_choice" });
    expect(snapshot!.polls[0].options.map((o) => o.label)).toEqual(["X", "Y"]);

    await openPoll(host.id, poll.id);
    await expect(updatePoll(host.id, poll.id, { question: "Late edit", type: "rating", options: [] })).rejects.toEqual(
      expectAppError("POLL_LOCKED"),
    );
    snapshot = await buildSnapshot(event.id, "host");
    expect(snapshot!.polls[0].question).toBe("Edited?");
  });

  it("hides draft and closed polls from attendees", async () => {
    const { host, event } = await createHostWithEvent();
    const poll = await createPollFor(host.id, event.id);
    expect((await buildSnapshot(event.id, "public"))!.activePoll).toBeNull();
    await openPoll(host.id, poll.id);
    expect((await buildSnapshot(event.id, "public"))!.activePoll?.id).toBe(poll.id);
    await closePoll(host.id, poll.id);
    const publicView = await buildSnapshot(event.id, "public");
    expect(publicView!.activePoll).toBeNull();
    expect(publicView!.polls).toEqual([]);
  });

  it("only lets the owner manage polls", async () => {
    const { host, event } = await createHostWithEvent();
    const { host: intruder } = await createHostWithEvent("Other");
    const poll = await createPollFor(host.id, event.id);

    await expect(openPoll(intruder.id, poll.id)).rejects.toEqual(expectAppError("NOT_FOUND"));
    await expect(deletePoll(intruder.id, poll.id)).rejects.toEqual(expectAppError("NOT_FOUND"));
    await expect(createPollFor(intruder.id, event.id)).rejects.toEqual(expectAppError("NOT_FOUND"));

    await deletePoll(host.id, poll.id);
    expect((await buildSnapshot(event.id, "host"))!.polls).toEqual([]);
  });
});
