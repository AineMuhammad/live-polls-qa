import { idSchema } from "@/lib/validation";
import { findHostEvent } from "@/server/events";
import { getCurrentHost } from "@/server/host-session";
import { snapshotStreamResponse } from "@/server/realtime/sse";

export const maxDuration = 300;

/** Host live stream: every poll and hidden questions. Owner only. */
export async function GET(request: Request, { params }: RouteContext<"/api/host/events/[eventId]/live">) {
  const host = await getCurrentHost();
  if (!host) return new Response("Unauthorized", { status: 401 });

  const eventId = idSchema.safeParse((await params).eventId);
  if (!eventId.success) return new Response("Event not found", { status: 404 });

  if (!(await findHostEvent(host.id, eventId.data))) return new Response("Event not found", { status: 404 });
  return snapshotStreamResponse(eventId.data, "host", request.signal);
}
