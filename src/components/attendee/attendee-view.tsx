"use client";

import { useState } from "react";
import type { EventSnapshot } from "@/lib/snapshot-types";
import type { AttendeeState } from "@/server/participants";
import { Brand } from "../brand";
import { ChartIcon, ChatIcon, UsersIcon } from "../icons";
import { LiveStatusBadge } from "../live/live-status";
import { useLiveSnapshot } from "../live/use-live-snapshot";
import { Alert } from "../ui/feedback";
import { Tabs, tabPanelProps } from "../ui/tabs";
import { DisplayNameEditor } from "./display-name-editor";
import { PollPanel } from "./poll-panel";
import { QuestionsPanel } from "./questions-panel";

type Tab = "poll" | "questions";

export function AttendeeView({
  code,
  initialSnapshot,
  initialState,
  initialDisplayName,
}: {
  code: string;
  initialSnapshot: EventSnapshot;
  initialState: AttendeeState;
  initialDisplayName: string | null;
}) {
  const { snapshot, status, ended } = useLiveSnapshot(initialSnapshot, `/api/live/${code}`);
  const [tab, setTab] = useState<Tab>(initialSnapshot.activePoll ? "poll" : "questions");
  const [displayName, setDisplayName] = useState(initialDisplayName);

  const activePoll = snapshot.activePoll;
  // When the host opens a new poll, bring everyone to it. A half-typed question is kept
  // because hidden tab panels stay mounted.
  const [shownPollId, setShownPollId] = useState(activePoll?.id ?? null);
  if ((activePoll?.id ?? null) !== shownPollId) {
    setShownPollId(activePoll?.id ?? null);
    if (activePoll) setTab("poll");
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-3 px-4">
          <Brand className="text-sm" />
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted tabular-nums">
              <UsersIcon className="size-3.5" /> {snapshot.participantCount}
              <span className="sr-only">participants</span>
            </span>
            <LiveStatusBadge status={status} />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-6 pb-12">
        <div className="flex flex-col gap-2">
          <span className="w-fit rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.2em] text-muted">
            #{snapshot.event.code}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">{snapshot.event.title}</h1>
          {snapshot.event.description && <p className="text-sm text-muted">{snapshot.event.description}</p>}
          <DisplayNameEditor code={code} displayName={displayName} onChange={setDisplayName} />
        </div>

        {ended && <Alert tone="warning">This event has ended. Thanks for taking part!</Alert>}

        <Tabs
          idPrefix="attendee"
          label="Event sections"
          value={tab}
          onChange={setTab}
          className="sticky top-16 z-20 shadow-card"
          items={[
            {
              id: "poll",
              label: (
                <>
                  <ChartIcon className="size-3.5" /> Poll
                </>
              ),
            },
            {
              id: "questions",
              label: (
                <>
                  <ChatIcon className="size-3.5" /> Q&amp;A
                  <span className="rounded-full bg-surface-muted px-1.5 text-[11px] text-muted tabular-nums">
                    {snapshot.questions.length}
                  </span>
                </>
              ),
            },
          ]}
        />

        <section {...tabPanelProps("attendee", "poll")} hidden={tab !== "poll"} className="outline-none">
          <PollPanel code={code} poll={activePoll} initiallyVoted={initialState.votedPollIds} />
        </section>
        <section {...tabPanelProps("attendee", "questions")} hidden={tab !== "questions"} className="outline-none">
          <QuestionsPanel
            code={code}
            questions={snapshot.questions}
            qaEnabled={snapshot.event.qaEnabled}
            canPostAnonymously={Boolean(displayName)}
            initiallyUpvoted={initialState.upvotedQuestionIds}
            snapshotVersion={snapshot.version}
          />
        </section>
      </main>
    </div>
  );
}
