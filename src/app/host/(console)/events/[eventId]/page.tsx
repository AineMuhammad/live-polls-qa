import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HostEventControl } from "@/components/host/host-event-control";
import { idSchema } from "@/lib/validation";
import { findHostEvent } from "@/server/events";
import { requireHost } from "@/server/host-session";
import { getJoinLink } from "@/server/join-link";
import { buildSnapshot } from "@/server/snapshot";

export const metadata: Metadata = { title: "Event control" };

export default async function HostEventPage({ params }: PageProps<"/host/events/[eventId]">) {
  const { eventId } = await params;
  const host = await requireHost(`/host/events/${eventId}`);
  const id = idSchema.safeParse(eventId);
  if (!id.success) notFound();

  const event = await findHostEvent(host.id, id.data);
  if (!event) notFound();

  const [snapshot, joinLink] = await Promise.all([buildSnapshot(event.id, "host"), getJoinLink(event.code)]);
  if (!snapshot) notFound();

  return <HostEventControl initialSnapshot={snapshot} joinLink={joinLink} />;
}
