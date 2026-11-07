"use client";

import { useState, type FormEvent } from "react";
import { limits } from "@/config";
import { cn } from "@/lib/cn";
import { isChoicePoll, pollTypeLabels, pollTypes, type PollType } from "@/lib/poll-types";
import type { EventSnapshot, PollView } from "@/lib/snapshot-types";
import { createPollAction, updatePollAction } from "@/server/actions/host";
import { CircleDotIcon, ListChecksIcon, PlusIcon, StarIcon, TextIcon, TrashIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert, Card } from "../ui/feedback";
import { Field, FieldError, Input } from "../ui/form";
import { useHostAction } from "./use-host-action";

const typeDetails: Record<PollType, { hint: string; icon: typeof StarIcon }> = {
  single_choice: { hint: "Pick one option", icon: CircleDotIcon },
  multiple_choice: { hint: "Pick any number", icon: ListChecksIcon },
  word_cloud: { hint: "Short free-text answers", icon: TextIcon },
  rating: { hint: "Score from 1 to 5", icon: StarIcon },
};

const letters = "ABCDEFGHIJ";

/** Creates a poll, or edits a draft when `poll` is given. */
export function PollComposer({
  eventId,
  poll,
  onSnapshot,
  onDone,
}: {
  eventId: string;
  poll?: PollView;
  onSnapshot: (snapshot: EventSnapshot) => void;
  onDone: () => void;
}) {
  const [question, setQuestion] = useState(poll?.question ?? "");
  const [type, setType] = useState<PollType>(poll?.type ?? "single_choice");
  const [options, setOptions] = useState<string[]>(poll?.options.map((option) => option.label) ?? ["", ""]);
  const { run, pending, error, fields } = useHostAction(onSnapshot);
  const idPrefix = poll ? `edit-${poll.id}` : "new-poll";

  function submit(event: FormEvent) {
    event.preventDefault();
    const input = { question, type, options: isChoicePoll(type) ? options : [] };
    run(() => (poll ? updatePollAction(eventId, poll.id, input) : createPollAction(eventId, input)), onDone);
  }

  function setOption(index: number, value: string) {
    setOptions((current) => current.map((option, i) => (i === index ? value : option)));
  }

  return (
    <Card className="shadow-lift">
      <form onSubmit={submit} className="flex flex-col" noValidate aria-label={poll ? "Edit poll" : "New poll"}>
        <div className="flex flex-col gap-5 p-5">
          <p className="text-[15px] font-semibold tracking-tight">{poll ? "Edit poll" : "New poll"}</p>
          <Field id={`${idPrefix}-question`} label="Question" error={fields.question}>
            {(aria) => (
              <Input
                {...aria}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={limits.pollQuestionMax}
                placeholder="What should we focus on next quarter?"
                autoFocus
              />
            )}
          </Field>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[13px] font-medium">Type</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {pollTypes.map((value) => {
                const { hint, icon: Icon } = typeDetails[value];
                const selected = type === value;
                return (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer flex-col gap-2 rounded-xl border p-3 text-sm transition-[border-color,background-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                      selected ? "border-primary bg-primary-soft/60 ring-1 ring-primary" : "border-border hover:border-border-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${idPrefix}-type`}
                      value={value}
                      checked={selected}
                      onChange={() => setType(value)}
                      className="sr-only"
                    />
                    <Icon className={cn("size-4", selected ? "text-primary" : "text-muted")} />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{pollTypeLabels[value]}</span>
                      <span className="text-xs text-muted">{hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {isChoicePoll(type) && (
            <fieldset className="flex flex-col gap-2" aria-describedby={fields.options ? `${idPrefix}-options-error` : undefined}>
              <legend className="mb-1.5 text-[13px] font-medium">Options</legend>
              {options.map((option, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted font-mono text-xs text-muted"
                  >
                    {letters[index]}
                  </span>
                  <Input
                    aria-label={`Option ${index + 1}`}
                    value={option}
                    onChange={(event) => setOption(index, event.target.value)}
                    maxLength={limits.pollOptionLabelMax}
                    placeholder={`Option ${index + 1}`}
                  />
                  <Button
                    variant="ghost"
                    className="size-10 shrink-0 px-0"
                    aria-label={`Remove option ${index + 1}`}
                    disabled={options.length <= limits.pollOptionsMin}
                    onClick={() => setOptions((current) => current.filter((_, i) => i !== index))}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              ))}
              <FieldError id={`${idPrefix}-options-error`}>{fields.options}</FieldError>
              {options.length < limits.pollOptionsMax && (
                <div className="pl-9">
                  <Button size="sm" variant="ghost" onClick={() => setOptions((current) => [...current, ""])}>
                    <PlusIcon /> Add option
                  </Button>
                </div>
              )}
            </fieldset>
          )}

          {error && !fields.question && !fields.options && <Alert tone="danger">{error}</Alert>}
        </div>

        <div className="flex justify-end gap-2 border-t border-border bg-surface-muted/40 px-5 py-3">
          <Button variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" pending={pending}>
            {poll ? "Save poll" : "Create poll"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
