"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult, FormState } from "@/lib/action-result";
import { displayNameSchema, idSchema, joinCodeSchema, questionInputSchema, voteAnswerSchema } from "@/lib/validation";
import { clientIp, ensureAttendeeTokenHash, findEventByRawCode, requireAttendee } from "../attendee-session";
import { findEventByCode } from "../events";
import { joinEvent } from "../participants";
import { submitQuestion, toggleUpvote } from "../questions";
import { castVote } from "../votes";
import { parseInput, runAction } from "./result";

/** Landing page form: look up a join code and go to the event. */
export async function findEventAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const code = joinCodeSchema.safeParse(String(formData.get("code") ?? ""));
  if (!code.success) return { fields: { code: code.error.issues[0].message } };

  const event = await findEventByCode(code.data);
  if (!event) return { fields: { code: "No event found with that code. Check it and try again." } };
  redirect(`/e/${event.code}`);
}

export async function joinEventAction(rawCode: string, _previous: FormState, formData: FormData): Promise<FormState> {
  const event = await findEventByRawCode(rawCode);
  if (!event) return { error: "This event no longer exists." };

  const name = displayNameSchema.safeParse(String(formData.get("displayName") ?? ""));
  if (!name.success) return { fields: { displayName: name.error.issues[0].message } };

  await joinEvent(event.id, await ensureAttendeeTokenHash(), name.data);
  redirect(`/e/${event.code}`);
}

export async function castVoteAction(rawCode: string, pollId: string, answer: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { event, participant } = await requireAttendee(rawCode);
    await castVote({
      eventId: event.id,
      participantId: participant.id,
      pollId: parseInput(idSchema, pollId),
      answer: parseInput(voteAnswerSchema, answer),
    });
    return null;
  });
}

export async function askQuestionAction(rawCode: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { event, participant } = await requireAttendee(rawCode);
    const { body, anonymous } = parseInput(questionInputSchema, input);
    await submitQuestion({ eventId: event.id, participantId: participant.id, ip: await clientIp(), body, anonymous });
    return null;
  });
}

export async function toggleUpvoteAction(rawCode: string, questionId: string): Promise<ActionResult<{ upvoted: boolean; upvotes: number }>> {
  return runAction(async () => {
    const { event, participant } = await requireAttendee(rawCode);
    return toggleUpvote({ eventId: event.id, participantId: participant.id, questionId: parseInput(idSchema, questionId) });
  });
}

const renameSchema = z.object({ displayName: displayNameSchema });

export async function renameAction(rawCode: string, input: unknown): Promise<ActionResult<{ displayName: string | null }>> {
  return runAction(async () => {
    const { event, participant } = await requireAttendee(rawCode);
    const { displayName } = parseInput(renameSchema, input);
    const updated = await joinEvent(event.id, participant.tokenHash, displayName);
    return { displayName: updated.displayName };
  });
}
