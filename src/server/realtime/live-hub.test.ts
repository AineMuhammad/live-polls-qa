import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { createHostWithEvent, createParticipants, createPollFor, resetDatabase } from "../../../tests/helpers/factories";
import { openPoll } from "../polls";
import { castVote } from "../votes";
import { liveHub } from "./live-hub";
import { formatSseMessage } from "./sse";

beforeEach(resetDatabase);
afterAll(closeDb);

function waitFor<T>(predicate: () => T | undefined, timeoutMs = 5_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const value = predicate();
      if (value !== undefined) return resolve(value);
      if (Date.now() - started > timeoutMs) return reject(new Error("Timed out waiting for snapshot"));
      setTimeout(tick, 25);
    };
    tick();
  });
}

describe("live hub over Postgres LISTEN/NOTIFY", () => {
  it("pushes fresh results to subscribers after votes commit", async () => {
    const { host, event } = await createHostWithEvent();
    const poll = await createPollFor(host.id, event.id);
    await openPoll(host.id, poll.id);
    const voters = await createParticipants(event.id, 20);

    const received: EventSnapshot[] = [];
    const unsubscribe = await liveHub().subscribe(event.id, "public", (snapshot) => {
      if (snapshot) received.push(snapshot);
    });

    const initial = received[0];
    expect(initial.activePoll?.results.totalResponses).toBe(0);
    const optionId = initial.activePoll!.options[0].id;

    await Promise.all(
      voters.map((voter) =>
        castVote({ eventId: event.id, participantId: voter.id, pollId: poll.id, answer: { type: "single_choice", optionId } }),
      ),
    );

    const final = await waitFor(() => received.find((s) => s.activePoll?.results.totalResponses === 20));
    unsubscribe();

    expect(final.version).toBeGreaterThan(initial.version);
    // The burst of 20 votes is coalesced into far fewer pushes.
    expect(received.length).toBeLessThan(10);
  });

  it("formats SSE messages", () => {
    expect(formatSseMessage("snapshot", { a: 1 })).toBe('event: snapshot\ndata: {"a":1}\n\n');
  });
});
