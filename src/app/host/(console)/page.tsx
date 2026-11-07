import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, ChartIcon, ChatIcon, UsersIcon } from "@/components/icons";
import { CreateEventDialog, CreateEventForm } from "@/components/host/create-event-form";
import { Card, IconTile } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { listHostEvents } from "@/server/events";
import { requireHost } from "@/server/host-session";

export const metadata: Metadata = { title: "Your events" };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export default async function HostDashboardPage() {
  const host = await requireHost("/host");
  const events = await listHostEvents(host.id);

  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader
        title="Your events"
        description="Create an event, share the code, and run polls and Q&A live."
        actions={events.length > 0 && <CreateEventDialog />}
      />

      {events.length === 0 ? (
        <Card className="mx-auto grid w-full max-w-3xl overflow-hidden md:grid-cols-2">
          <div className="flex flex-col gap-3 border-b border-border bg-surface-muted/50 p-8 md:border-r md:border-b-0">
            <IconTile>
              <ChartIcon className="size-[18px]" />
            </IconTile>
            <h2 className="text-lg font-semibold tracking-tight">No events yet</h2>
            <p className="text-sm leading-relaxed text-muted">
              Create your first event to get a join code and QR code. Prepare polls ahead of time, then open them live.
            </p>
          </div>
          <div className="p-8">
            <CreateEventForm />
          </div>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Events">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/host/events/${event.id}`}
                className="group flex h-full flex-col gap-4 rounded-card border border-border bg-surface p-5 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-lift"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.2em]">
                    {event.code}
                  </span>
                  <span className="text-xs text-muted">{dateFormat.format(event.createdAt)}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <h2 className="font-semibold tracking-tight break-words">{event.title}</h2>
                  {event.description && <p className="line-clamp-2 text-sm text-muted">{event.description}</p>}
                </div>
                <div className="mt-auto flex items-center gap-4 border-t border-border pt-4 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <ChartIcon className="size-3.5" /> {event.pollCount} polls
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ChatIcon className="size-3.5" /> {event.questionCount} questions
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <UsersIcon className="size-3.5" /> {event.participantCount}
                    <span className="sr-only">joined</span>
                  </span>
                  <ArrowRightIcon className="ml-auto size-4 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
