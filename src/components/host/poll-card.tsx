"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { pluralize } from "@/lib/format";
import { pollTypeLabels } from "@/lib/poll-types";
import type { EventSnapshot, PollView } from "@/lib/snapshot-types";
import { closePollAction, deletePollAction, openPollAction } from "@/server/actions/host";
import { PencilIcon, PlayIcon, StopIcon, TrashIcon } from "../icons";
import { PollResults } from "../results/poll-results";
import { Button } from "../ui/button";
import { ConfirmButton } from "../ui/confirm-button";
import { Alert, StatusPill } from "../ui/feedback";
import { PollComposer } from "./poll-composer";
import { useHostAction } from "./use-host-action";

const status = {
  draft: <StatusPill tone="neutral">Draft</StatusPill>,
  open: (
    <StatusPill tone="success" pulse>
      Live
    </StatusPill>
  ),
  closed: <StatusPill tone="neutral">Closed</StatusPill>,
} as const;

export function PollCard({
  eventId,
  poll,
  onSnapshot,
}: {
  eventId: string;
  poll: PollView;
  onSnapshot: (snapshot: EventSnapshot) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { run, pending, error } = useHostAction(onSnapshot);

  if (editing) {
    return (
      <li>
        <PollComposer eventId={eventId} poll={poll} onSnapshot={onSnapshot} onDone={() => setEditing(false)} />
      </li>
    );
  }

  const live = poll.status === "open";

  return (
    <li
      className={cn(
        "overflow-hidden rounded-card border bg-surface shadow-card transition-shadow",
        live ? "border-success/50 ring-4 ring-success/10" : "border-border",
      )}
      aria-label={`Poll ${poll.position}: ${poll.question}`}
    >
      <div className="flex gap-4 p-5">
        <span
          aria-hidden
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted font-mono text-[11px] font-medium text-muted"
        >
          {String(poll.position).padStart(2, "0")}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            {status[poll.status]}
            <span>{pollTypeLabels[poll.type]}</span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{pluralize(poll.results.totalResponses, "response")}</span>
          </div>
          <h3 className="font-medium tracking-tight break-words">{poll.question}</h3>
        </div>
      </div>

      {poll.status === "draft" ? (
        poll.options.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 px-5 pb-5 pl-16 text-[13px]">
            {poll.options.map((option) => (
              <li key={option.id} className="rounded-md border border-border bg-surface-muted/60 px-2 py-0.5 text-muted">
                {option.label}
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="border-t border-border bg-surface-muted/30 px-5 py-5 sm:pl-16">
          <PollResults results={poll.results} />
        </div>
      )}

      {error && (
        <div className="px-5 pb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-1 border-t border-border px-3 py-2">
        {poll.status === "draft" && (
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            <PencilIcon /> Edit
          </Button>
        )}
        {!live && (
          <ConfirmButton confirmLabel="Delete poll" onConfirm={() => run(() => deletePollAction(eventId, poll.id))} pending={pending}>
            <TrashIcon /> Delete
          </ConfirmButton>
        )}
        {live ? (
          <Button size="sm" variant="secondary" pending={pending} onClick={() => run(() => closePollAction(eventId, poll.id))}>
            <StopIcon className="size-3.5" /> Close
          </Button>
        ) : (
          <Button size="sm" variant="accent" pending={pending} onClick={() => run(() => openPollAction(eventId, poll.id))}>
            <PlayIcon className="size-3.5" /> {poll.status === "draft" ? "Open" : "Reopen"}
          </Button>
        )}
      </div>
    </li>
  );
}
