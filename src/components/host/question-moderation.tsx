"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { sortQuestions, type QuestionSort } from "@/lib/question-order";
import type { EventSnapshot, QuestionView } from "@/lib/snapshot-types";
import { moderateQuestionAction, updateEventSettingsAction } from "@/server/actions/host";
import { ArrowUpIcon, ChatIcon, CheckIcon, EyeIcon, EyeOffIcon, PinIcon } from "../icons";
import { QuestionItem } from "../questions/question-item";
import { SortToggle } from "../questions/sort-toggle";
import { Button } from "../ui/button";
import { Alert, Card, EmptyState, Panel } from "../ui/feedback";
import { Tabs } from "../ui/tabs";
import { useHostAction } from "./use-host-action";

type Filter = "open" | "answered" | "hidden";

const filters: Record<Filter, (question: QuestionView) => boolean> = {
  open: (q) => !q.isHidden && !q.isAnswered,
  answered: (q) => !q.isHidden && q.isAnswered,
  hidden: (q) => q.isHidden,
};

const emptyCopy: Record<Filter, string> = {
  open: "New audience questions appear here as they come in.",
  answered: "Questions you mark as answered move here.",
  hidden: "Hidden questions are only visible to you.",
};

export function QuestionModeration({
  event,
  questions,
  onSnapshot,
}: {
  event: EventSnapshot["event"];
  questions: QuestionView[];
  onSnapshot: (snapshot: EventSnapshot) => void;
}) {
  const [filter, setFilter] = useState<Filter>("open");
  const [sort, setSort] = useState<QuestionSort>("popular");
  const toggleQa = useHostAction(onSnapshot);

  const counts = {
    open: questions.filter(filters.open).length,
    answered: questions.filter(filters.answered).length,
    hidden: questions.filter(filters.hidden).length,
  };
  const visible = sortQuestions(questions.filter(filters[filter]), sort);

  return (
    <Panel
      title="Q&A"
      titleId="questions-heading"
      description="Pin the question you're answering; hide anything off-topic."
      actions={
        <Button
          size="sm"
          variant="secondary"
          pending={toggleQa.pending}
          aria-pressed={event.qaEnabled}
          onClick={() =>
            toggleQa.run(() =>
              updateEventSettingsAction(event.id, {
                title: event.title,
                description: event.description,
                qaEnabled: !event.qaEnabled,
              }),
            )
          }
        >
          {!toggleQa.pending && (
            <span aria-hidden className={cn("size-1.5 rounded-full", event.qaEnabled ? "bg-success" : "bg-muted")} />
          )}
          {event.qaEnabled ? "Questions open" : "Questions closed"}
        </Button>
      }
    >
      {toggleQa.error && <Alert tone="danger">{toggleQa.error}</Alert>}

      <div className="flex flex-col gap-3">
        <Tabs
          idPrefix="moderation"
          label="Filter questions"
          value={filter}
          onChange={setFilter}
          items={[
            { id: "open", label: `Open (${counts.open})` },
            { id: "answered", label: `Answered (${counts.answered})` },
            { id: "hidden", label: `Hidden (${counts.hidden})` },
          ]}
        />
        <div className="flex justify-end">
          <SortToggle value={sort} onChange={setSort} />
        </div>
      </div>

      <div role="tabpanel" id={`moderation-panel-${filter}`} aria-labelledby={`moderation-tab-${filter}`}>
        {visible.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <EmptyState icon={<ChatIcon className="size-[18px]" />} title="Nothing here yet" description={emptyCopy[filter]} />
          </Card>
        ) : (
          <ul className="flex flex-col gap-2.5" aria-label="Questions to moderate">
            {visible.map((question) => (
              <ModeratedQuestion key={question.id} eventId={event.id} question={question} onSnapshot={onSnapshot} />
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function ModeratedQuestion({
  eventId,
  question,
  onSnapshot,
}: {
  eventId: string;
  question: QuestionView;
  onSnapshot: (snapshot: EventSnapshot) => void;
}) {
  const { run, pending, error } = useHostAction(onSnapshot);
  const moderate = (flags: Partial<Pick<QuestionView, "isAnswered" | "isPinned" | "isHidden">>) =>
    run(() => moderateQuestionAction(eventId, question.id, flags));

  return (
    <QuestionItem
      question={question}
      votes={
        <span className="flex h-fit min-w-11 shrink-0 flex-col items-center gap-0.5 rounded-[10px] border border-border bg-surface-muted/60 px-2 py-1.5 text-sm font-semibold tabular-nums">
          <ArrowUpIcon className="size-3.5 text-muted" />
          {question.upvotes}
          <span className="sr-only">upvotes</span>
        </span>
      }
      footer={
        <div className="flex flex-col gap-2 border-t border-border px-2 py-1.5">
          <div className="flex flex-wrap gap-0.5" role="group" aria-label="Moderate question">
            <Button size="sm" variant="ghost" disabled={pending} aria-pressed={question.isPinned} onClick={() => moderate({ isPinned: !question.isPinned })}>
              <PinIcon className={cn("size-3.5", question.isPinned && "text-primary")} /> {question.isPinned ? "Unpin" : "Pin"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} aria-pressed={question.isAnswered} onClick={() => moderate({ isAnswered: !question.isAnswered })}>
              <CheckIcon className={cn("size-3.5", question.isAnswered && "text-success")} />
              {question.isAnswered ? "Mark unanswered" : "Mark answered"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} aria-pressed={question.isHidden} onClick={() => moderate({ isHidden: !question.isHidden })}>
              {question.isHidden ? <EyeIcon className="size-3.5" /> : <EyeOffIcon className="size-3.5" />}
              {question.isHidden ? "Show" : "Hide"}
            </Button>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
        </div>
      }
    />
  );
}
