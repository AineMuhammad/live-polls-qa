"use client";

import { useState } from "react";
import type { EventSnapshot, PollView } from "@/lib/snapshot-types";
import { ChartIcon, PlusIcon } from "../icons";
import { Button } from "../ui/button";
import { Card, EmptyState, Panel } from "../ui/feedback";
import { PollCard } from "./poll-card";
import { PollComposer } from "./poll-composer";

export function PollsManager({
  eventId,
  polls,
  onSnapshot,
}: {
  eventId: string;
  polls: PollView[];
  onSnapshot: (snapshot: EventSnapshot) => void;
}) {
  const [composing, setComposing] = useState(false);

  return (
    <Panel
      title="Polls"
      titleId="polls-heading"
      description="Prepare polls in advance. Opening one closes the poll that was live."
      actions={
        !composing && (
          <Button size="sm" onClick={() => setComposing(true)}>
            <PlusIcon /> New poll
          </Button>
        )
      }
    >
      {composing && <PollComposer eventId={eventId} onSnapshot={onSnapshot} onDone={() => setComposing(false)} />}

      {polls.length === 0 && !composing ? (
        <Card className="border-dashed shadow-none">
          <EmptyState
            icon={<ChartIcon className="size-[18px]" />}
            title="No polls yet"
            description="Create single choice, multiple choice, word cloud or rating polls, then open them one at a time."
            action={
              <Button size="sm" variant="secondary" onClick={() => setComposing(true)}>
                <PlusIcon /> Create a poll
              </Button>
            }
          />
        </Card>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Polls">
          {polls.map((poll) => (
            <PollCard key={poll.id} eventId={eventId} poll={poll} onSnapshot={onSnapshot} />
          ))}
        </ol>
      )}
    </Panel>
  );
}
