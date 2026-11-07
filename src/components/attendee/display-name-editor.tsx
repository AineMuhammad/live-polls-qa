"use client";

import { useState, useTransition, type FormEvent } from "react";
import { limits } from "@/config";
import { renameAction } from "@/server/actions/attendee";
import { Button } from "../ui/button";
import { FieldError, Input, Label } from "../ui/form";

export function DisplayNameEditor({
  code,
  displayName,
  onChange,
}: {
  code: string;
  displayName: string | null;
  onChange: (name: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(displayName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await renameAction(code, { displayName: draft });
      if (!result.ok) return setError(result.error);
      onChange(result.data.displayName);
      setError(null);
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        Participating as <span className="font-medium text-foreground">{displayName ?? "Anonymous"}</span>
        <span aria-hidden>·</span>
        <button
          type="button"
          className="rounded font-medium text-primary underline-offset-4 hover:underline"
          onClick={() => {
            setDraft(displayName ?? "");
            setEditing(true);
          }}
        >
          Change
        </button>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-1 flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 shadow-card" noValidate>
      <Label htmlFor="rename">Your name (leave empty to be anonymous)</Label>
      <div className="flex gap-2">
        <Input
          id="rename"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={limits.displayNameMax}
          autoComplete="nickname"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "rename-error" : undefined}
        />
        <Button type="submit" pending={pending}>
          Save
        </Button>
        <Button variant="ghost" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
      <FieldError id="rename-error">{error}</FieldError>
    </form>
  );
}
