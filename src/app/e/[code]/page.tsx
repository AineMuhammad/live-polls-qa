import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AttendeeView } from "@/components/attendee/attendee-view";
import { JoinEventForm } from "@/components/attendee/join-event-form";
import { findEventByRawCode, getCurrentParticipant } from "@/server/attendee-session";
import { getAttendeeState } from "@/server/participants";
import { buildSnapshot } from "@/server/snapshot";

export const metadata: Metadata = { title: "Live event" };

export default async function AttendeePage({ params }: PageProps<"/e/[code]">) {
  const { code } = await params;
  const event = await findEventByRawCode(code);
  if (!event) notFound();
  // Canonical URL, so "/e/team26" and "/e/TEAM26" are the same page.
  if (code !== event.code) redirect(`/e/${event.code}`);

  const participant = await getCurrentParticipant(event.id);
  if (!participant) {
    return <JoinEventForm code={event.code} title={event.title} description={event.description} />;
  }

  const [snapshot, attendeeState] = await Promise.all([buildSnapshot(event.id, "public"), getAttendeeState(participant.id)]);
  if (!snapshot) notFound();

  return (
    <AttendeeView
      code={event.code}
      initialSnapshot={snapshot}
      initialState={attendeeState}
      initialDisplayName={participant.displayName}
    />
  );
}
