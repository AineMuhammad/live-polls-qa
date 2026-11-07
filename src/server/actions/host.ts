"use server";

import { redirect } from "next/navigation";
import type { ActionResult, FormState } from "@/lib/action-result";
import { AppError } from "@/lib/errors";
import type { EventSnapshot } from "@/lib/snapshot-types";
import {
  eventInputSchema,
  eventSettingsSchema,
  fieldErrors,
  idSchema,
  pollInputSchema,
  questionModerationSchema,
} from "@/lib/validation";
import { createEvent, deleteEvent, getHostEvent, updateEventSettings } from "../events";
import { getCurrentHost, requireHostForAction } from "../host-session";
import { closePoll, createPoll, deletePoll, openPoll, updatePoll } from "../polls";
import { moderateQuestion } from "../questions";
import { buildSnapshot } from "../snapshot";
import { parseInput, runAction } from "./result";

type SnapshotResult = Promise<ActionResult<EventSnapshot>>;

/**
 * Runs a host mutation and returns the fresh host snapshot, so the control view updates
 * instantly even before the SSE push arrives.
 */
function hostMutation(rawEventId: string, mutate: (hostId: string, eventId: string) => Promise<unknown>): SnapshotResult {
  return runAction(async () => {
    const host = await requireHostForAction();
    const eventId = parseInput(idSchema, rawEventId);
    await getHostEvent(host.id, eventId);
    await mutate(host.id, eventId);
    const snapshot = await buildSnapshot(eventId, "host");
    if (!snapshot) throw new AppError("NOT_FOUND", "Event not found");
    return snapshot;
  });
}

export async function createEventAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const host = await getCurrentHost();
  if (!host) redirect("/signin?callbackUrl=/host");

  const parsed = eventInputSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
  });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };

  const event = await createEvent(host.id, parsed.data);
  redirect(`/host/events/${event.id}`);
}

export async function updateEventSettingsAction(eventId: string, input: unknown): SnapshotResult {
  return hostMutation(eventId, (hostId, id) => updateEventSettings(hostId, id, parseInput(eventSettingsSchema, input)));
}

export async function deleteEventAction(rawEventId: string): Promise<ActionResult> {
  const result = await runAction(async () => {
    const host = await requireHostForAction();
    await deleteEvent(host.id, parseInput(idSchema, rawEventId));
    return null;
  });
  if (result.ok) redirect("/host");
  return result;
}

export async function createPollAction(eventId: string, input: unknown): SnapshotResult {
  return hostMutation(eventId, (hostId, id) => createPoll(hostId, id, parseInput(pollInputSchema, input)));
}

export async function updatePollAction(eventId: string, pollId: string, input: unknown): SnapshotResult {
  return hostMutation(eventId, (hostId) =>
    updatePoll(hostId, parseInput(idSchema, pollId), parseInput(pollInputSchema, input)),
  );
}

export async function deletePollAction(eventId: string, pollId: string): SnapshotResult {
  return hostMutation(eventId, (hostId) => deletePoll(hostId, parseInput(idSchema, pollId)));
}

export async function openPollAction(eventId: string, pollId: string): SnapshotResult {
  return hostMutation(eventId, (hostId) => openPoll(hostId, parseInput(idSchema, pollId)));
}

export async function closePollAction(eventId: string, pollId: string): SnapshotResult {
  return hostMutation(eventId, (hostId) => closePoll(hostId, parseInput(idSchema, pollId)));
}

export async function moderateQuestionAction(eventId: string, questionId: string, flags: unknown): SnapshotResult {
  return hostMutation(eventId, (hostId) =>
    moderateQuestion(hostId, parseInput(idSchema, questionId), parseInput(questionModerationSchema, flags)),
  );
}
