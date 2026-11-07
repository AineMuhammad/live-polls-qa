"use client";

import { useCallback, useEffect, useState } from "react";
import type { EventSnapshot } from "@/lib/snapshot-types";

export type LiveStatus = "connecting" | "live" | "reconnecting" | "offline";

/**
 * Subscribes to an event's SSE stream and keeps the newest snapshot.
 * EventSource reconnects automatically; `apply` lets action responses update the UI
 * immediately. Snapshots carry a version so a late, older one never overwrites a newer one.
 */
export function useLiveSnapshot(initial: EventSnapshot, streamUrl: string) {
  const [snapshot, setSnapshot] = useState(initial);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [ended, setEnded] = useState(false);

  const apply = useCallback((next: EventSnapshot) => {
    setSnapshot((current) => (next.version >= current.version ? next : current));
  }, []);

  useEffect(() => {
    const source = new EventSource(streamUrl);
    source.onopen = () => setStatus("live");
    source.onerror = () => setStatus(source.readyState === EventSource.CLOSED ? "offline" : "reconnecting");
    source.addEventListener("snapshot", (message) => apply(JSON.parse(message.data) as EventSnapshot));
    source.addEventListener("gone", () => {
      source.close();
      setEnded(true);
      setStatus("offline");
    });
    return () => source.close();
  }, [streamUrl, apply]);

  return { snapshot, status, ended, apply };
}
