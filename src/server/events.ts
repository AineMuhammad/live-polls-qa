import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { AppError, isUniqueViolation } from "@/lib/errors";
import { generateJoinCode } from "@/lib/join-code";
import type { z } from "zod";
import type { eventInputSchema, eventSettingsSchema } from "@/lib/validation";
import { notifyEventChanged } from "./realtime/notify";

export type Event = typeof events.$inferSelect;
type EventInput = z.infer<typeof eventInputSchema>;
type EventSettings = z.infer<typeof eventSettingsSchema>;

const MAX_CODE_ATTEMPTS = 8;

export async function createEvent(
  hostId: string,
  input: EventInput,
  generateCode: () => string = generateJoinCode,
): Promise<Event> {
  // ~887M possible codes, so a collision is rare; retrying on the unique index is enough.
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    try {
      const [event] = await db
        .insert(events)
        .values({ hostId, title: input.title, description: input.description, code: generateCode() })
        .returning();
      return event;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new Error("Could not generate a unique join code");
}

export type HostEventSummary = Event & {
  pollCount: number;
  questionCount: number;
  participantCount: number;
};

export async function listHostEvents(hostId: string): Promise<HostEventSummary[]> {
  return db
    .select({
      id: events.id,
      hostId: events.hostId,
      title: events.title,
      description: events.description,
      code: events.code,
      qaEnabled: events.qaEnabled,
      createdAt: events.createdAt,
      // Raw SQL keeps the correlated column references table-qualified.
      pollCount: sql<number>`(select count(*)::int from polls p where p.event_id = events.id)`,
      questionCount: sql<number>`(select count(*)::int from questions q where q.event_id = events.id)`,
      participantCount: sql<number>`(select count(*)::int from participants pa where pa.event_id = events.id)`,
    })
    .from(events)
    .where(eq(events.hostId, hostId))
    .orderBy(desc(events.createdAt));
}

/** Returns the event only if it belongs to the host, so other hosts' ids look like missing ones. */
export async function findHostEvent(hostId: string, eventId: string): Promise<Event | null> {
  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.hostId, hostId)));
  return event ?? null;
}

export async function getHostEvent(hostId: string, eventId: string): Promise<Event> {
  const event = await findHostEvent(hostId, eventId);
  if (!event) throw new AppError("NOT_FOUND", "Event not found");
  return event;
}

export async function findEventByCode(code: string): Promise<Event | null> {
  const [event] = await db.select().from(events).where(eq(events.code, code));
  return event ?? null;
}

export async function updateEventSettings(hostId: string, eventId: string, input: EventSettings): Promise<void> {
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(events)
      .set({ title: input.title, description: input.description, qaEnabled: input.qaEnabled })
      .where(and(eq(events.id, eventId), eq(events.hostId, hostId)))
      .returning({ id: events.id });
    if (updated.length === 0) throw new AppError("NOT_FOUND", "Event not found");
    await notifyEventChanged(tx, eventId);
  });
}

export async function deleteEvent(hostId: string, eventId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const deleted = await tx
      .delete(events)
      .where(and(eq(events.id, eventId), eq(events.hostId, hostId)))
      .returning({ id: events.id });
    if (deleted.length === 0) throw new AppError("NOT_FOUND", "Event not found");
    // Lets connected attendees know the event is gone.
    await notifyEventChanged(tx, eventId);
  });
}
