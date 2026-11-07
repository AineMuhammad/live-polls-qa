import { findEventByRawCode } from "@/server/attendee-session";
import { snapshotStreamResponse } from "@/server/realtime/sse";

// Streams are closed by the server before this limit; EventSource then reconnects.
export const maxDuration = 300;

/** Public live stream for attendees and the room: open poll results and visible questions. */
export async function GET(request: Request, { params }: RouteContext<"/api/live/[code]">) {
  const { code } = await params;
  const event = await findEventByRawCode(code);
  if (!event) return new Response("Event not found", { status: 404 });
  return snapshotStreamResponse(event.id, "public", request.signal);
}
