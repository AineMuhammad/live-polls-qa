import { z } from "zod";
import { AppError } from "@/lib/errors";
import { idSchema } from "@/lib/validation";
import { exportEventCsv, exportKinds } from "@/server/export";
import { getCurrentHost } from "@/server/host-session";

const paramsSchema = z.object({ eventId: idSchema, kind: z.enum(exportKinds) });

/** Downloads poll results or questions as CSV. Owner only. */
export async function GET(_request: Request, { params }: RouteContext<"/api/host/events/[eventId]/export/[kind]">) {
  const host = await getCurrentHost();
  if (!host) return new Response("Unauthorized", { status: 401 });

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return new Response("Not found", { status: 404 });

  try {
    const { filename, csv } = await exportEventCsv(host.id, parsed.data.eventId, parsed.data.kind);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") return new Response("Not found", { status: 404 });
    throw error;
  }
}
