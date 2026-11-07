import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import { isValidJoinCode } from "@/lib/join-code";
import { createHost, createHostWithEvent, createParticipants, createPollFor, resetDatabase } from "../../tests/helpers/factories";
import { createEvent, deleteEvent, findEventByCode, getHostEvent, listHostEvents, updateEventSettings } from "./events";
import { findParticipant, joinEvent } from "./participants";
import { buildSnapshot } from "./snapshot";

const expectAppError = (code: string) => expect.objectContaining({ name: "AppError", code });

beforeEach(resetDatabase);
afterAll(closeDb);

describe("events", () => {
  it("creates an event with a valid unique join code", async () => {
    const host = await createHost();
    const event = await createEvent(host.id, { title: "Town hall", description: "Quarterly" });
    expect(isValidJoinCode(event.code)).toBe(true);
    expect(await findEventByCode(event.code)).toMatchObject({ id: event.id });
  });

  it("retries when a generated code is already taken", async () => {
    const host = await createHost();
    await createEvent(host.id, { title: "First", description: null }, () => "AAAAAA");
    const codes = ["AAAAAA", "AAAAAA", "BBBBBB"];
    const second = await createEvent(host.id, { title: "Second", description: null }, () => codes.shift()!);
    expect(second.code).toBe("BBBBBB");
  });

  it("lists only the host's events with counts", async () => {
    const { host, event } = await createHostWithEvent("Mine");
    await createHostWithEvent("Not mine");
    await createParticipants(event.id, 4);
    await createPollFor(host.id, event.id);

    const list = await listHostEvents(host.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: "Mine", pollCount: 1, questionCount: 0, participantCount: 4 });
  });

  it("hides other hosts' events", async () => {
    const { event } = await createHostWithEvent();
    const intruder = await createHost();
    await expect(getHostEvent(intruder.id, event.id)).rejects.toEqual(expectAppError("NOT_FOUND"));
    await expect(
      updateEventSettings(intruder.id, event.id, { title: "Hacked", description: null, qaEnabled: false }),
    ).rejects.toEqual(expectAppError("NOT_FOUND"));
    await expect(deleteEvent(intruder.id, event.id)).rejects.toEqual(expectAppError("NOT_FOUND"));
  });

  it("updates settings and deletes with everything attached", async () => {
    const { host, event } = await createHostWithEvent();
    await updateEventSettings(host.id, event.id, { title: "Renamed", description: "New", qaEnabled: false });
    expect((await buildSnapshot(event.id, "public"))!.event).toMatchObject({ title: "Renamed", qaEnabled: false });

    await createPollFor(host.id, event.id);
    await deleteEvent(host.id, event.id);
    expect(await buildSnapshot(event.id, "host")).toBeNull();
  });
});

describe("participants", () => {
  it("joins once per browser token and updates the name on rejoin", async () => {
    const { event } = await createHostWithEvent();
    const first = await joinEvent(event.id, "token-hash", "Ada");
    const again = await joinEvent(event.id, "token-hash", "Ada L.");
    expect(again.id).toBe(first.id);
    expect(again.displayName).toBe("Ada L.");
    expect((await findParticipant(event.id, "token-hash"))?.displayName).toBe("Ada L.");
    expect((await buildSnapshot(event.id, "public"))!.participantCount).toBe(1);
  });

  it("treats the same browser as a separate attendee in another event", async () => {
    const { event } = await createHostWithEvent();
    const { event: other } = await createHostWithEvent();
    const a = await joinEvent(event.id, "same-token", null);
    const b = await joinEvent(other.id, "same-token", null);
    expect(a.id).not.toBe(b.id);
  });
});
