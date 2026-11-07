"use client";

import { useActionState } from "react";
import { JOIN_CODE_LENGTH } from "@/lib/join-code";
import { findEventAction } from "@/server/actions/attendee";
import { ArrowRightIcon } from "./icons";
import { Button } from "./ui/button";
import { FieldError, Input, Label } from "./ui/form";

export function JoinCodeForm() {
  const [state, action, pending] = useActionState(findEventAction, null);
  const error = state?.fields?.code;

  return (
    <form action={action} className="flex flex-col gap-2.5" noValidate>
      <Label htmlFor="join-code">Event code</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="join-code"
          name="code"
          placeholder="e.g. TEAM26"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={JOIN_CODE_LENGTH + 4}
          className="h-12 font-mono text-lg tracking-[0.25em] uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case sm:h-12 sm:text-lg"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "join-code-error" : undefined}
          required
        />
        <Button type="submit" size="lg" pending={pending} className="sm:px-6">
          Join
          {!pending && <ArrowRightIcon />}
        </Button>
      </div>
      <FieldError id="join-code-error">{error}</FieldError>
    </form>
  );
}
