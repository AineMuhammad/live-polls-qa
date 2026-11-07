"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { sortQuestions, type QuestionSort } from "@/lib/question-order";
import type { QuestionView } from "@/lib/snapshot-types";
import { toggleUpvoteAction } from "@/server/actions/attendee";
import { ChatIcon } from "../icons";
import { Alert, Card, EmptyState } from "../ui/feedback";
import { SortToggle } from "../questions/sort-toggle";
import { QuestionItem } from "../questions/question-item";
import { AskQuestionForm } from "./ask-question-form";
import { UpvoteButton } from "./upvote-button";

/** Authoritative count from the action, shown until a newer snapshot arrives. */
type UpvoteOverride = { upvotes: number; afterVersion: number };

export function QuestionsPanel({
  code,
  questions,
  qaEnabled,
  canPostAnonymously,
  initiallyUpvoted,
  snapshotVersion,
}: {
  code: string;
  questions: QuestionView[];
  qaEnabled: boolean;
  canPostAnonymously: boolean;
  initiallyUpvoted: string[];
  snapshotVersion: number;
}) {
  const [sort, setSort] = useState<QuestionSort>("popular");
  const [upvoted, setUpvoted] = useState(() => new Set(initiallyUpvoted));
  const [overrides, setOverrides] = useState<Record<string, UpvoteOverride>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const latestVersion = useRef(snapshotVersion);

  useEffect(() => {
    latestVersion.current = snapshotVersion;
  }, [snapshotVersion]);

  function toggle(questionId: string) {
    setPendingId(questionId);
    setError(null);
    startTransition(async () => {
      const result = await toggleUpvoteAction(code, questionId);
      setPendingId(null);
      if (!result.ok) return setError(result.error);
      const { upvoted: isUpvoted, upvotes } = result.data;
      setUpvoted((current) => {
        const next = new Set(current);
        if (isUpvoted) next.add(questionId);
        else next.delete(questionId);
        return next;
      });
      setOverrides((current) => ({ ...current, [questionId]: { upvotes, afterVersion: latestVersion.current } }));
    });
  }

  const visible = sortQuestions(
    questions.map((question) => {
      const override = overrides[question.id];
      return override && snapshotVersion <= override.afterVersion ? { ...question, upvotes: override.upvotes } : question;
    }),
    sort,
  );

  return (
    <div className="flex flex-col gap-5">
      {qaEnabled ? (
        <AskQuestionForm code={code} canPostAnonymously={canPostAnonymously} />
      ) : (
        <Alert tone="warning">The host has closed questions for now.</Alert>
      )}

      <div className="flex items-center justify-between gap-2 pt-2">
        <h2 className="text-[15px] font-semibold tracking-tight">
          Questions <span className="font-normal text-muted tabular-nums">{visible.length}</span>
        </h2>
        <SortToggle value={sort} onChange={setSort} />
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {visible.length === 0 ? (
        <Card className="border-dashed shadow-none">
          <EmptyState
            icon={<ChatIcon className="size-[18px]" />}
            title="No questions yet"
            description={qaEnabled ? "Be the first to ask something." : undefined}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-2.5" aria-label="Audience questions">
          {visible.map((question) => (
            <QuestionItem
              key={question.id}
              question={question}
              votes={
                <UpvoteButton
                  count={question.upvotes}
                  upvoted={upvoted.has(question.id)}
                  pending={pendingId === question.id}
                  onClick={() => toggle(question.id)}
                />
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
