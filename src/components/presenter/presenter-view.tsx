"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { pluralize } from "@/lib/format";
import { pollTypeLabels } from "@/lib/poll-types";
import { sortQuestions } from "@/lib/question-order";
import type { EventSnapshot, QuestionView } from "@/lib/snapshot-types";
import type { JoinLink } from "@/server/join-link";
import { ArrowUpIcon, ExpandIcon, LogoMark, PinIcon } from "../icons";
import { LiveStatusBadge } from "../live/live-status";
import { useLiveSnapshot } from "../live/use-live-snapshot";
import { PollResults } from "../results/poll-results";

type Mode = "auto" | "poll" | "questions";

const modeLabels: Record<Mode, string> = { auto: "Auto", poll: "Poll", questions: "Q&A" };
const TOP_QUESTIONS = 5;

/**
 * Full-screen projector view. "Auto" shows the live poll when one is open, otherwise
 * the top questions. Keyboard: A / P / Q switch mode, F toggles full screen.
 */
export function PresenterView({ initialSnapshot, joinLink }: { initialSnapshot: EventSnapshot; joinLink: JoinLink }) {
  const { snapshot, status } = useLiveSnapshot(initialSnapshot, `/api/host/events/${initialSnapshot.event.id}/live`);
  const [mode, setMode] = useState<Mode>("auto");

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "f") toggleFullscreen();
      if (key === "a") setMode("auto");
      if (key === "p") setMode("poll");
      if (key === "q") setMode("questions");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleFullscreen]);

  const showing = mode === "auto" ? (snapshot.activePoll ? "poll" : "questions") : mode;
  // The host stream includes hidden questions; never put those on the big screen.
  const roomQuestions = sortQuestions(
    snapshot.questions.filter((question) => !question.isHidden && !question.isAnswered),
    "popular",
  );

  return (
    <div className="theme-presenter relative flex min-h-screen flex-1 flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="backdrop-grid pointer-events-none absolute inset-x-0 top-0 h-[70vh]" />

      <header className="relative flex flex-wrap items-center justify-between gap-6 px-10 pt-8 pb-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-on-ink">
            <LogoMark className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{snapshot.event.title}</h1>
            <div className="mt-1.5">
              <LiveStatusBadge status={status} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5 rounded-2xl border border-border bg-surface/80 py-3 pr-3 pl-6 backdrop-blur">
          <div className="text-right">
            <p className="text-base text-muted">
              Join at <span className="font-medium text-foreground">{joinLink.displayHost}</span>
            </p>
            <p className="font-mono text-4xl font-semibold tracking-[0.25em]">{snapshot.event.code}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL, nothing to optimize */}
          <img src={joinLink.qrDataUrl} alt={`QR code for ${joinLink.displayUrl}`} className="size-24 rounded-xl bg-white p-1.5" />
        </div>
      </header>

      <main id="main" className="relative flex flex-1 flex-col justify-center px-10 py-10 lg:px-20">
        {showing === "poll" ? (
          <PollStage snapshot={snapshot} />
        ) : (
          <QuestionsStage questions={roomQuestions} qaEnabled={snapshot.event.qaEnabled} />
        )}
      </main>

      <footer className="relative flex items-center justify-between gap-4 px-10 pb-6 text-sm text-muted">
        <span className="tabular-nums">{pluralize(snapshot.participantCount, "participant")}</span>
        <div className="flex items-center gap-2 opacity-50 transition-opacity focus-within:opacity-100 hover:opacity-100">
          <div role="group" aria-label="What to show" className="flex rounded-xl border border-border bg-surface p-0.5">
            {(Object.keys(modeLabels) as Mode[]).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  "rounded-[10px] px-3 py-1.5 text-[13px] font-medium",
                  mode === value ? "bg-surface-muted text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                {modeLabels[value]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-1.5 text-[13px] hover:text-foreground"
          >
            <ExpandIcon className="size-3.5" /> Full screen
            <kbd className="rounded border border-border px-1 font-mono text-[11px]">F</kbd>
          </button>
        </div>
      </footer>
    </div>
  );
}

function Waiting({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="text-6xl font-semibold tracking-tight text-balance">{title}</p>
      {subtitle && <p className="max-w-2xl text-2xl text-muted text-balance">{subtitle}</p>}
    </div>
  );
}

function PollStage({ snapshot }: { snapshot: EventSnapshot }) {
  const poll = snapshot.activePoll;
  if (!poll) {
    return <Waiting title="Waiting for the next poll" subtitle="Scan the QR code or enter the code above to join." />;
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12">
      <div className="flex flex-col gap-4">
        <p className="text-lg font-medium tracking-wide text-primary uppercase">{pollTypeLabels[poll.type]}</p>
        <h2 className="text-6xl leading-[1.08] font-semibold tracking-[-0.03em] text-balance">{poll.question}</h2>
      </div>
      <PollResults results={poll.results} size="presenter" />
    </div>
  );
}

function QuestionsStage({ questions, qaEnabled }: { questions: QuestionView[]; qaEnabled: boolean }) {
  const [featured, ...rest] = questions;
  if (!featured) {
    return qaEnabled ? (
      <Waiting title="Ask your questions" subtitle="Join with the code above and send a question. Upvote the ones you want answered." />
    ) : (
      <Waiting title="Q&A is closed" />
    );
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div
        className={cn(
          "flex flex-col gap-6 rounded-3xl border bg-surface/80 p-10 backdrop-blur",
          featured.isPinned ? "border-primary/60 ring-8 ring-primary/10" : "border-border",
        )}
      >
        {featured.isPinned && (
          <p className="inline-flex items-center gap-2 text-lg font-medium text-primary">
            <PinIcon className="size-5" /> Now answering
          </p>
        )}
        <p className="text-5xl leading-tight font-semibold tracking-tight text-balance break-words">{featured.body}</p>
        <QuestionMeta question={featured} className="text-xl" />
      </div>
      {rest.length > 0 && (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rest.slice(0, TOP_QUESTIONS - 1).map((question) => (
            <li key={question.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface/70 px-7 py-5">
              <p className="text-2xl leading-snug break-words">{question.body}</p>
              <QuestionMeta question={question} className="text-base" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuestionMeta({ question, className }: { question: QuestionView; className?: string }) {
  return (
    <p className={cn("flex items-center gap-4 text-muted", className)}>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-semibold text-foreground tabular-nums">
        <ArrowUpIcon className="size-4 text-primary" /> {question.upvotes}
      </span>
      <span>{question.authorName ?? "Anonymous"}</span>
    </p>
  );
}
