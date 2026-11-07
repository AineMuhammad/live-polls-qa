"use client";

import { useState, useTransition, type FormEvent } from "react";
import { limits } from "@/config";
import { cn } from "@/lib/cn";
import { RATING_VALUES } from "@/lib/results";
import type { PollView } from "@/lib/snapshot-types";
import type { VoteAnswer } from "@/lib/validation";
import { castVoteAction } from "@/server/actions/attendee";
import { CheckIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert } from "../ui/feedback";
import { Input, Label } from "../ui/form";

const LETTERS = "ABCDEFGHIJ";

// The native input is a transparent layer over the whole card, so clicks, keyboard and focus stay native.
const choiceClasses =
  "group relative flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-[15px] shadow-xs transition-[border-color,background-color,box-shadow] duration-150 hover:border-border-strong has-[:checked]:border-primary has-[:checked]:bg-primary-soft/50 has-[:checked]:ring-1 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary";

export function VoteForm({
  code,
  poll,
  onVoted,
  onAlreadyVoted,
}: {
  code: string;
  poll: PollView;
  onVoted: () => void;
  onAlreadyVoted: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const answer: VoteAnswer | null =
    poll.type === "single_choice"
      ? selected[0]
        ? { type: "single_choice", optionId: selected[0] }
        : null
      : poll.type === "multiple_choice"
        ? selected.length
          ? { type: "multiple_choice", optionIds: selected }
          : null
        : poll.type === "word_cloud"
          ? text.trim()
            ? { type: "word_cloud", text }
            : null
          : rating
            ? { type: "rating", rating }
            : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!answer) return;
    startTransition(async () => {
      const result = await castVoteAction(code, poll.id, answer);
      if (result.ok) return onVoted();
      if (result.code === "ALREADY_VOTED") return onAlreadyVoted();
      setError(result.error);
    });
  }

  const legendId = `poll-${poll.id}-question`;
  const multiple = poll.type === "multiple_choice";

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      {(poll.type === "single_choice" || multiple) && (
        <fieldset className="flex flex-col gap-2" aria-labelledby={legendId}>
          {multiple && <p className="pb-1 text-[13px] text-muted">Select all that apply.</p>}
          {poll.options.map((option, index) => (
            <label key={option.id} className={choiceClasses}>
              <input
                type={multiple ? "checkbox" : "radio"}
                name="choice"
                aria-label={option.label}
                value={option.id}
                checked={selected.includes(option.id)}
                onChange={(event) =>
                  setSelected((current) =>
                    !multiple ? [option.id] : event.target.checked ? [...current, option.id] : current.filter((id) => id !== option.id),
                  )
                }
                className="absolute inset-0 z-10 cursor-pointer opacity-0"
              />
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center border border-border bg-surface-muted font-mono text-xs font-medium text-muted transition-colors group-has-[:checked]:border-primary group-has-[:checked]:bg-primary group-has-[:checked]:text-on-primary",
                  multiple ? "rounded-md" : "rounded-full",
                )}
              >
                <span className="group-has-[:checked]:hidden">{LETTERS[index]}</span>
                <CheckIcon className="hidden size-3.5 group-has-[:checked]:block" />
              </span>
              <span className="min-w-0 break-words">{option.label}</span>
            </label>
          ))}
        </fieldset>
      )}

      {poll.type === "word_cloud" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`word-${poll.id}`}>Your answer</Label>
          <Input
            id={`word-${poll.id}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={limits.wordCloudAnswerMax}
            placeholder="A word or short phrase"
            autoComplete="off"
            className="h-12 sm:h-12"
            aria-describedby={`word-${poll.id}-count`}
          />
          <p id={`word-${poll.id}-count`} className="text-right text-xs text-muted tabular-nums">
            {text.length}/{limits.wordCloudAnswerMax}
          </p>
        </div>
      )}

      {poll.type === "rating" && (
        <fieldset aria-labelledby={legendId} className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-2">
            {RATING_VALUES.map((value) => (
              <label key={value} className={cn(choiceClasses, "flex-col justify-center gap-1 px-0 py-3.5 text-center")}>
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  aria-label={`${value} out of 5`}
                  className="absolute inset-0 z-10 cursor-pointer opacity-0"
                />
                <span
                  aria-hidden
                  className={cn("text-xl leading-none transition-colors", rating !== null && value <= rating ? "text-primary" : "text-border-strong")}
                >
                  ★
                </span>
                <span className="text-sm font-medium tabular-nums" aria-hidden>
                  {value}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted" aria-hidden>
            <span>Poor</span>
            <span>Excellent</span>
          </div>
        </fieldset>
      )}

      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" pending={pending} disabled={!answer}>
        Submit answer
      </Button>
    </form>
  );
}
