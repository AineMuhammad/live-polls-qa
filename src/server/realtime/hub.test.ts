import { afterEach, describe, expect, it, vi } from "vitest";
import type { Audience, EventSnapshot } from "@/lib/snapshot-types";
import { LiveHub } from "./hub";

function fakeSnapshot(eventId: string, audience: Audience, version: number): EventSnapshot {
  return {
    version,
    audience,
    event: { id: eventId, code: "ABCDEF", title: "Test", description: null, qaEnabled: true },
    participantCount: 0,
    activePoll: null,
    polls: [],
    questions: [],
  };
}

function setup() {
  let version = 0;
  const build = vi.fn(
    async (eventId: string, audience: Audience): Promise<EventSnapshot | null> => fakeSnapshot(eventId, audience, ++version),
  );
  let reconnect = () => {};
  const listen = vi.fn(async (_onChange: (eventId: string) => void, onReconnect: () => void) => {
    reconnect = onReconnect;
  });
  const hub = new LiveHub({ build, listen, debounceMs: 50 });
  return { hub, build, listen, reconnect: () => reconnect() };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("LiveHub", () => {
  it("sends the current snapshot immediately on subscribe and listens only once", async () => {
    const { hub, build, listen } = setup();
    const first = vi.fn();
    const second = vi.fn();
    await hub.subscribe("e1", "public", first);
    await hub.subscribe("e1", "public", second);

    expect(listen).toHaveBeenCalledTimes(1);
    expect(build).toHaveBeenCalledTimes(2);
    expect(first).toHaveBeenCalledWith(expect.objectContaining({ audience: "public" }));
  });

  it("coalesces a burst of notifications into one build per audience", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    const attendee = vi.fn();
    const host = vi.fn();
    await hub.subscribe("e1", "public", attendee);
    await hub.subscribe("e1", "public", vi.fn());
    await hub.subscribe("e1", "host", host);
    build.mockClear();

    for (let i = 0; i < 500; i++) hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60);

    expect(build).toHaveBeenCalledTimes(2);
    expect(build.mock.calls.map(([, audience]) => audience).sort()).toEqual(["host", "public"]);
    expect(attendee).toHaveBeenLastCalledWith(expect.objectContaining({ audience: "public" }));
    expect(host).toHaveBeenLastCalledWith(expect.objectContaining({ audience: "host" }));
  });

  it("ignores notifications for events nobody on this instance is watching", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    hub.notify("nobody");
    await vi.advanceTimersByTimeAsync(100);
    expect(build).not.toHaveBeenCalled();
  });

  it("stops publishing after the last subscriber leaves", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    const unsubscribe = await hub.subscribe("e1", "public", vi.fn());
    unsubscribe();
    build.mockClear();

    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(100);
    expect(build).not.toHaveBeenCalled();
  });

  it("publishes again if changes arrive while a snapshot is being built", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    const listener = vi.fn();
    await hub.subscribe("e1", "public", listener);

    let release = () => {};
    build.mockImplementationOnce(
      (eventId, audience) =>
        new Promise((resolve) => {
          release = () => resolve(fakeSnapshot(eventId, audience, 100));
        }),
    );

    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60); // first publish starts and blocks
    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60); // arrives mid-publish
    release();
    await vi.advanceTimersByTimeAsync(60); // follow-up publish

    const versions = listener.mock.calls.map(([snapshot]) => (snapshot as EventSnapshot).version);
    expect(versions.at(-2)).toBe(100);
    expect(versions.at(-1)).toBeGreaterThan(1);
    expect(build).toHaveBeenCalledTimes(3);
  });

  it("refreshes every watched event after the listener reconnects", async () => {
    vi.useFakeTimers();
    const { hub, build, reconnect } = setup();
    await hub.subscribe("e1", "public", vi.fn());
    await hub.subscribe("e2", "host", vi.fn());
    build.mockClear();

    reconnect();
    await vi.advanceTimersByTimeAsync(60);
    expect(build.mock.calls.map(([eventId]) => eventId).sort()).toEqual(["e1", "e2"]);
  });

  it("forwards a deleted event as null", async () => {
    const { hub, build } = setup();
    build.mockResolvedValueOnce(null);
    const listener = vi.fn();
    await hub.subscribe("gone", "public", listener);
    expect(listener).toHaveBeenCalledWith(null);
  });
});
