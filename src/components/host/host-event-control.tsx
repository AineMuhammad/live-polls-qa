"use client";

import Link from "next/link";
import type { EventSnapshot } from "@/lib/snapshot-types";
import type { JoinLink } from "@/server/join-link";
import { ArrowLeftIcon, DownloadIcon, ExternalIcon, UsersIcon } from "../icons";
import { LiveStatusBadge } from "../live/live-status";
import { useLiveSnapshot } from "../live/use-live-snapshot";
import { buttonClasses } from "../ui/button";
import { PageHeader } from "../ui/page-header";
import { EventSettingsDialog } from "./event-settings-panel";
import { PollsManager } from "./polls-manager";
import { QuestionModeration } from "./question-moderation";
import { SharePanel } from "./share-panel";

export function HostEventControl({ initialSnapshot, joinLink }: { initialSnapshot: EventSnapshot; joinLink: JoinLink }) {
  const eventId = initialSnapshot.event.id;
  const { snapshot, status, apply } = useLiveSnapshot(initialSnapshot, `/api/host/events/${eventId}/live`);
  const { event } = snapshot;
  const openQuestions = snapshot.questions.filter((question) => !question.isHidden && !question.isAnswered).length;

  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        eyebrow={
          <Link href="/host" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-foreground">
            <ArrowLeftIcon className="size-3.5" />
            All events
          </Link>
        }
        title={event.title}
        description={event.description}
        meta={
          <>
            <LiveStatusBadge status={status} />
            <span className="inline-flex items-center gap-1.5">
              <UsersIcon className="size-3.5" /> {snapshot.participantCount} joined
            </span>
          </>
        }
        actions={
          <>
            <a href={`/api/host/events/${eventId}/export/results`} download className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <DownloadIcon /> Results CSV
            </a>
            <a href={`/api/host/events/${eventId}/export/questions`} download className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <DownloadIcon /> Questions CSV
            </a>
            <EventSettingsDialog event={event} onSnapshot={apply} />
            <a
              href={`/host/events/${eventId}/present`}
              target="_blank"
              rel="noopener"
              className={buttonClasses({ variant: "primary", size: "sm" })}
            >
              <ExternalIcon /> Presenter view
            </a>
          </>
        }
      />

      <SharePanel
        code={event.code}
        joinLink={joinLink}
        stats={[
          { label: "Participants", value: snapshot.participantCount },
          { label: "Polls", value: snapshot.polls.length },
          { label: "Open questions", value: openQuestions },
        ]}
      />

      <div className="grid items-start gap-10 lg:grid-cols-5 lg:gap-8">
        <section aria-labelledby="polls-heading" className="lg:col-span-3">
          <PollsManager eventId={eventId} polls={snapshot.polls} onSnapshot={apply} />
        </section>
        <section aria-labelledby="questions-heading" className="lg:col-span-2">
          <QuestionModeration event={event} questions={snapshot.questions} onSnapshot={apply} />
        </section>
      </div>
    </main>
  );
}
