"use client";

import { useState } from "react";
import { pollTypeLabels } from "@/lib/poll-types";
import type { PollView } from "@/lib/snapshot-types";
import { ChartIcon, CheckIcon } from "../icons";
import { PollResults } from "../results/poll-results";
import { Card, EmptyState } from "../ui/feedback";
import { VoteForm } from "./vote-form";

export function PollPanel({ code, poll, initiallyVoted }: { code: string; poll: PollView | null; initiallyVoted: string[] }) {
  const [voted, setVoted] = useState(() => new Set(initiallyVoted));
  const [notice, setNotice] = useState<{ pollId: string; message: string } | null>(null);

  if (!poll) {
    return (
      <Card className="border-dashed shadow-none">
        <EmptyState
          icon={<ChartIcon className="size-[18px]" />}
          title="No active poll"
          description="Hang tight. When the host opens a poll it will appear here automatically."
        />
      </Card>
    );
  }

  const hasVoted = voted.has(poll.id);

  function markVoted(message: string) {
    setVoted((current) => new Set(current).add(poll!.id));
    setNotice({ pollId: poll!.id, message });
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-2 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
        <p className="text-xs font-medium tracking-wide text-primary uppercase">{pollTypeLabels[poll.type]}</p>
        <h2 className="text-xl leading-snug font-semibold tracking-tight break-words" id={`poll-${poll.id}-question`}>
          {poll.question}
        </h2>
      </div>
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">
        {hasVoted ? (
          <div className="flex flex-col gap-5">
            {notice?.pollId === poll.id && (
              <p role="status" className="flex items-center gap-2 text-sm font-medium text-success">
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-success-soft">
                  <CheckIcon className="size-3" />
                </span>
                {notice.message}
              </p>
            )}
            <div aria-live="polite">
              <PollResults results={poll.results} />
            </div>
          </div>
        ) : (
          <VoteForm
            key={poll.id}
            code={code}
            poll={poll}
            onVoted={() => markVoted("Thanks, your answer is in.")}
            onAlreadyVoted={() => markVoted("You've already answered this poll.")}
          />
        )}
      </div>
    </Card>
  );
}
