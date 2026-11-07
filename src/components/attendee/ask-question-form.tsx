"use client";

import { useState, useTransition, type FormEvent } from "react";
import { limits } from "@/config";
import { askQuestionAction } from "@/server/actions/attendee";
import { Button } from "../ui/button";
import { Alert } from "../ui/feedback";
import { Checkbox, Label } from "../ui/form";

export function AskQuestionForm({ code, canPostAnonymously }: { code: string; canPostAnonymously: boolean }) {
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await askQuestionAction(code, { body, anonymous: canPostAnonymously && anonymous });
      if (!result.ok) return setMessage({ tone: "danger", text: result.error });
      setBody("");
      setMessage({ tone: "success", text: "Question sent." });
    });
  }

  const tooShort = body.trim().length < limits.questionMin;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
        <Label htmlFor="question-body" className="sr-only">
          Ask the speaker
        </Label>
        <textarea
          id="question-body"
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (message?.tone === "success") setMessage(null);
          }}
          maxLength={limits.questionMax}
          placeholder="Ask the speaker a question…"
          rows={3}
          aria-describedby="question-body-count"
          className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-base leading-relaxed placeholder:text-muted/70 focus:outline-none sm:text-[15px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/40 px-3 py-2">
          {canPostAnonymously ? (
            <Checkbox
              label="Post anonymously"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
              className="pl-1 text-[13px]"
            />
          ) : (
            <span className="pl-1 text-[13px] text-muted">Posting anonymously</span>
          )}
          <div className="flex items-center gap-3">
            <span id="question-body-count" className="text-xs text-muted tabular-nums">
              {body.length}/{limits.questionMax}
            </span>
            <Button type="submit" size="sm" pending={pending} disabled={tooShort}>
              Send
            </Button>
          </div>
        </div>
      </div>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </form>
  );
}
