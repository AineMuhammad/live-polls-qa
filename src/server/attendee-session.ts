import "server-only";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { attendeeCookie } from "@/config";
import { AppError } from "@/lib/errors";
import { joinCodeSchema } from "@/lib/validation";
import { findEventByCode, type Event } from "./events";
import { findParticipant, hashAttendeeToken, type Participant } from "./participants";

/**
 * Attendees have no account. Each browser gets a random token in an httpOnly cookie;
 * the database stores only its hash, scoped per event.
 */
async function readTokenHash(): Promise<string | null> {
  const token = (await cookies()).get(attendeeCookie.name)?.value;
  return token ? hashAttendeeToken(token) : null;
}

/** Returns this browser's token hash, issuing a new cookie if needed. Server actions only. */
export async function ensureAttendeeTokenHash(): Promise<string> {
  const existing = await readTokenHash();
  if (existing) return existing;

  const token = randomBytes(32).toString("base64url");
  (await cookies()).set(attendeeCookie.name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: attendeeCookie.maxAgeSeconds,
  });
  return hashAttendeeToken(token);
}

export async function getCurrentParticipant(eventId: string): Promise<Participant | null> {
  const tokenHash = await readTokenHash();
  return tokenHash ? findParticipant(eventId, tokenHash) : null;
}

export async function findEventByRawCode(rawCode: string): Promise<Event | null> {
  const code = joinCodeSchema.safeParse(rawCode);
  return code.success ? findEventByCode(code.data) : null;
}

/** Resolves the event and the attendee making this request, or throws. */
export async function requireAttendee(rawCode: string): Promise<{ event: Event; participant: Participant }> {
  const event = await findEventByRawCode(rawCode);
  if (!event) throw new AppError("NOT_FOUND", "This event no longer exists");
  const participant = await getCurrentParticipant(event.id);
  if (!participant) throw new AppError("NOT_JOINED", "Please join the event first");
  return { event, participant };
}

/** Best-effort client IP from the platform's proxy headers (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string | null> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headerList.get("x-real-ip") || null;
}
