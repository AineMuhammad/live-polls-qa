import type { Audience, EventSnapshot } from "@/lib/snapshot-types";

export type SnapshotListener = (snapshot: EventSnapshot | null) => void;

export type HubDependencies = {
  /** Starts listening for change notifications; `onReconnect` fires when a dropped connection recovers. */
  listen: (onChange: (eventId: string) => void, onReconnect: () => void) => Promise<void>;
  build: (eventId: string, audience: Audience) => Promise<EventSnapshot | null>;
  debounceMs: number;
  onError?: (error: unknown) => void;
};

type Subscriber = { audience: Audience; listener: SnapshotListener };

type Topic = {
  subscribers: Set<Subscriber>;
  timer: ReturnType<typeof setTimeout> | null;
  publishing: boolean;
  pendingWhilePublishing: boolean;
};

/**
 * Per-process fan-out of live event snapshots.
 *
 * Every write calls pg_notify; each server instance holds one LISTEN connection and,
 * after a short debounce, builds ONE snapshot per audience and pushes it to all of its
 * local SSE subscribers. 500 votes in a second therefore cost a handful of snapshot
 * queries per instance, not 500 × subscribers.
 */
export class LiveHub {
  private readonly topics = new Map<string, Topic>();
  private listening: Promise<void> | null = null;

  constructor(private readonly deps: HubDependencies) {}

  async subscribe(eventId: string, audience: Audience, listener: SnapshotListener): Promise<() => void> {
    await this.ensureListening();

    const topic = this.topics.get(eventId) ?? this.createTopic(eventId);
    const subscriber: Subscriber = { audience, listener };
    topic.subscribers.add(subscriber);

    try {
      listener(await this.deps.build(eventId, audience));
    } catch (error) {
      this.deps.onError?.(error);
    }

    return () => {
      topic.subscribers.delete(subscriber);
      if (topic.subscribers.size === 0 && !topic.publishing) {
        if (topic.timer) clearTimeout(topic.timer);
        this.removeTopic(eventId, topic);
      }
    };
  }

  /** Called for every change notification. Coalesces bursts per event. */
  notify(eventId: string): void {
    const topic = this.topics.get(eventId);
    if (!topic || topic.timer) return;
    topic.timer = setTimeout(() => {
      topic.timer = null;
      void this.publish(eventId, topic);
    }, this.deps.debounceMs);
  }

  private createTopic(eventId: string): Topic {
    const topic: Topic = { subscribers: new Set(), timer: null, publishing: false, pendingWhilePublishing: false };
    this.topics.set(eventId, topic);
    return topic;
  }

  private removeTopic(eventId: string, topic: Topic): void {
    if (this.topics.get(eventId) === topic) this.topics.delete(eventId);
  }

  private ensureListening(): Promise<void> {
    this.listening ??= this.deps
      .listen(
        (eventId) => this.notify(eventId),
        // Notifications sent while disconnected are lost, so refresh everything.
        () => this.topics.forEach((_, eventId) => this.notify(eventId)),
      )
      .catch((error) => {
        this.listening = null;
        throw error;
      });
    return this.listening;
  }

  private async publish(eventId: string, topic: Topic): Promise<void> {
    // Publishing one at a time per event keeps snapshots in order on each stream.
    if (topic.publishing) {
      topic.pendingWhilePublishing = true;
      return;
    }
    topic.publishing = true;
    try {
      const audiences = new Set([...topic.subscribers].map((subscriber) => subscriber.audience));
      for (const audience of audiences) {
        const snapshot = await this.deps.build(eventId, audience);
        for (const subscriber of topic.subscribers) {
          if (subscriber.audience === audience) subscriber.listener(snapshot);
        }
      }
    } catch (error) {
      this.deps.onError?.(error);
    } finally {
      topic.publishing = false;
      if (topic.pendingWhilePublishing) {
        topic.pendingWhilePublishing = false;
        this.notify(eventId);
      } else if (topic.subscribers.size === 0) {
        this.removeTopic(eventId, topic);
      }
    }
  }
}
