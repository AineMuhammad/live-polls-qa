import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { questionRateLimits } from "@/config";
import { closeDb, db } from "@/db";
import { createHostWithEvent, createParticipants, resetDatabase } from "../../tests/helpers/factories";
import { updateEventSettings } from "./events";
import { getAttendeeState } from "./participants";
import { moderateQuestion, submitQuestion, toggleUpvote } from "./questions";
import { consumeRateLimit } from "./rate-limit";
import { buildSnapshot } from "./snapshot";

const expectAppError = (code: string) => expect.objectContaining({ name: "AppError", code });

beforeEach(resetDatabase);
afterAll(closeDb);

async function setup(attendees = 1) {
  const { host, event } = await createHostWithEvent();
  const participants = await createParticipants(event.id, attendees);
  return { host, event, participants };
}

describe("submitQuestion", () => {
  it("records the author's display name unless they ask anonymously", async () => {
    const { event, participants } = await setup(2);
    const named = participants[1];
    await submitQuestion({ eventId: event.id, participantId: named.id, ip: null, body: "Named question?", anonymous: false });
    await submitQuestion({ eventId: event.id, participantId: named.id, ip: null, body: "Secret question?", anonymous: true });

    const snapshot = await buildSnapshot(event.id, "public");
    const byBody = Object.fromEntries(snapshot!.questions.map((q) => [q.body, q.authorName]));
    expect(byBody).toEqual({ "Named question?": named.displayName, "Secret question?": null });
  });

  it("rate-limits each attendee", async () => {
    const { event, participants } = await setup(2);
    const [spammer, other] = participants;
    const ask = (participantId: string, n: number) =>
      submitQuestion({ eventId: event.id, participantId, ip: null, body: `Question number ${n}`, anonymous: false });

    for (let i = 0; i < questionRateLimits.perParticipant.limit; i++) await ask(spammer.id, i);
    await expect(ask(spammer.id, 99)).rejects.toEqual(expectAppError("RATE_LIMITED"));

    // Another attendee is unaffected.
    await expect(ask(other.id, 1)).resolves.toBeDefined();
  });

  it("holds the limit under concurrent submissions", async () => {
    const { event, participants } = await setup(1);
    const outcomes = await Promise.allSettled(
      Array.from({ length: 12 }, (_, i) =>
        submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: null, body: `Burst ${i}`, anonymous: false }),
      ),
    );
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(questionRateLimits.perParticipant.limit);
  });

  it("applies the per-IP limit across attendees", async () => {
    const { event, participants } = await setup(1);
    for (let i = 0; i < questionRateLimits.perIp.limit; i++) {
      await consumeRateLimit(db, "question:ip:203.0.113.9", 1_000, 60);
    }
    await expect(
      submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: "203.0.113.9", body: "From a busy IP", anonymous: false }),
    ).rejects.toEqual(expectAppError("RATE_LIMITED"));
  });

  it("refuses questions when Q&A is closed", async () => {
    const { host, event, participants } = await setup(1);
    await updateEventSettings(host.id, event.id, { title: event.title, description: null, qaEnabled: false });
    await expect(
      submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: null, body: "Anyone there?", anonymous: false }),
    ).rejects.toEqual(expectAppError("QA_CLOSED"));
  });

  it("refuses attendees of another event", async () => {
    const { event } = await setup(0);
    const { event: other } = await createHostWithEvent();
    const [outsider] = await createParticipants(other.id, 1);
    await expect(
      submitQuestion({ eventId: event.id, participantId: outsider.id, ip: null, body: "Sneaky?", anonymous: false }),
    ).rejects.toEqual(expectAppError("NOT_JOINED"));
  });
});

describe("rate limiter", () => {
  it("resets after the window", async () => {
    const first = await consumeRateLimit(db, "window-test", 1, 1);
    const second = await consumeRateLimit(db, "window-test", 1, 1);
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    await new Promise((resolve) => setTimeout(resolve, 1_100));
    expect((await consumeRateLimit(db, "window-test", 1, 1)).allowed).toBe(true);
  });
});

describe("upvotes", () => {
  it("counts concurrent upvotes once per attendee", async () => {
    const { event, participants } = await setup(60);
    const { id: questionId } = await submitQuestion({
      eventId: event.id,
      participantId: participants[0].id,
      ip: null,
      body: "Popular question?",
      anonymous: false,
    });

    await Promise.all(participants.map((p) => toggleUpvote({ eventId: event.id, participantId: p.id, questionId })));
    const snapshot = await buildSnapshot(event.id, "public");
    expect(snapshot!.questions[0].upvotes).toBe(60);
  });

  it("toggles an upvote off and on", async () => {
    const { event, participants } = await setup(1);
    const voter = participants[0];
    const { id: questionId } = await submitQuestion({ eventId: event.id, participantId: voter.id, ip: null, body: "Toggle me?", anonymous: false });

    expect(await toggleUpvote({ eventId: event.id, participantId: voter.id, questionId })).toEqual({ upvoted: true, upvotes: 1 });
    expect((await getAttendeeState(voter.id)).upvotedQuestionIds).toEqual([questionId]);
    expect(await toggleUpvote({ eventId: event.id, participantId: voter.id, questionId })).toEqual({ upvoted: false, upvotes: 0 });
    expect((await buildSnapshot(event.id, "public"))!.questions[0].upvotes).toBe(0);
  });

  it("cannot upvote a hidden question", async () => {
    const { host, event, participants } = await setup(1);
    const { id: questionId } = await submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: null, body: "Off topic?", anonymous: false });
    await moderateQuestion(host.id, questionId, { isHidden: true });
    await expect(toggleUpvote({ eventId: event.id, participantId: participants[0].id, questionId })).rejects.toEqual(
      expectAppError("NOT_FOUND"),
    );
  });
});

describe("moderateQuestion", () => {
  it("pins, answers and hides; hidden questions are host-only", async () => {
    const { host, event, participants } = await setup(1);
    const { id } = await submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: null, body: "Moderate me?", anonymous: false });

    await moderateQuestion(host.id, id, { isPinned: true, isAnswered: true });
    let hostView = await buildSnapshot(event.id, "host");
    expect(hostView!.questions[0]).toMatchObject({ isPinned: true, isAnswered: true, isHidden: false });

    await moderateQuestion(host.id, id, { isHidden: true });
    hostView = await buildSnapshot(event.id, "host");
    const publicView = await buildSnapshot(event.id, "public");
    expect(hostView!.questions).toHaveLength(1);
    expect(publicView!.questions).toHaveLength(0);
  });

  it("only lets the event's host moderate", async () => {
    const { event, participants } = await setup(1);
    const { host: intruder } = await createHostWithEvent("Someone else's");
    const { id } = await submitQuestion({ eventId: event.id, participantId: participants[0].id, ip: null, body: "Protected?", anonymous: false });
    await expect(moderateQuestion(intruder.id, id, { isHidden: true })).rejects.toEqual(expectAppError("NOT_FOUND"));
  });
});
