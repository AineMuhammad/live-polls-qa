import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";
import type { QuestionView } from "@/lib/snapshot-types";
import { CheckIcon, EyeOffIcon, PinIcon } from "../icons";
import { Badge } from "../ui/feedback";

/**
 * One question row, shared by the attendee list and the host moderation list.
 * `votes` renders in the leading column (upvote button or count); `footer` below the body.
 */
export function QuestionItem({ question, votes, footer }: { question: QuestionView; votes?: ReactNode; footer?: ReactNode }) {
  const initial = question.authorName?.charAt(0);
  return (
    <li
      className={cn(
        "flex flex-col rounded-card border bg-surface shadow-card transition-colors",
        question.isPinned ? "border-primary/50 ring-4 ring-primary/10" : "border-border",
      )}
    >
      <div className="flex gap-3.5 p-4">
        {votes}
        <div className={cn("flex min-w-0 flex-1 flex-col gap-2", (question.isAnswered || question.isHidden) && "opacity-70")}>
          {(question.isPinned || question.isAnswered || question.isHidden) && (
            <div className="flex flex-wrap gap-1.5">
              {question.isPinned && (
                <Badge tone="primary">
                  <PinIcon className="size-3" /> Pinned
                </Badge>
              )}
              {question.isAnswered && (
                <Badge tone="success">
                  <CheckIcon className="size-3" /> Answered
                </Badge>
              )}
              {question.isHidden && (
                <Badge tone="warning">
                  <EyeOffIcon className="size-3" /> Hidden
                </Badge>
              )}
            </div>
          )}
          <p className="text-[15px] leading-relaxed break-words whitespace-pre-line">{question.body}</p>
          <p className="flex items-center gap-2 text-xs text-muted">
            <span
              aria-hidden
              className={cn(
                "inline-flex size-5 items-center justify-center rounded-full text-[10px] font-semibold uppercase",
                question.authorName ? "bg-surface-muted text-foreground/80" : "border border-dashed border-border-strong",
              )}
            >
              {question.authorName && initial}
            </span>
            <span className="font-medium text-foreground/80">{question.authorName ?? "Anonymous"}</span>
            <span aria-hidden>·</span>
            <time dateTime={question.createdAt} suppressHydrationWarning>
              {timeAgo(question.createdAt)}
            </time>
          </p>
        </div>
      </div>
      {footer}
    </li>
  );
}
