"use client";

import { useActionState } from "react";
import { limits } from "@/config";
import { joinEventAction } from "@/server/actions/attendee";
import { Brand } from "../brand";
import { ArrowRightIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert } from "../ui/feedback";
import { Field, Input } from "../ui/form";

export function JoinEventForm({ code, title, description }: { code: string; title: string; description: string | null }) {
  const [state, action, pending] = useActionState(joinEventAction.bind(null, code), null);

  return (
    <main id="main" className="relative flex flex-1 flex-col items-center justify-center gap-10 overflow-hidden px-4 py-12">
      <div aria-hidden className="backdrop-grid pointer-events-none absolute inset-x-0 top-0 h-[420px]" />
      <Brand className="relative" />
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface/90 p-2 shadow-lift backdrop-blur">
        <div className="flex flex-col gap-6 rounded-xl border border-border bg-surface p-6">
          <div className="flex flex-col gap-2">
            <span className="w-fit rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.2em] text-muted">
              #{code}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
            {description && <p className="text-sm leading-relaxed text-muted">{description}</p>}
          </div>
          <form action={action} className="flex flex-col gap-4" noValidate>
            <Field
              id="displayName"
              label="Your name (optional)"
              hint="Shown next to your questions. Leave it empty to stay anonymous."
              error={state?.fields?.displayName}
            >
              {(aria) => (
                <Input {...aria} name="displayName" autoComplete="nickname" maxLength={limits.displayNameMax} placeholder="Anonymous" />
              )}
            </Field>
            {state?.error && <Alert tone="danger">{state.error}</Alert>}
            <Button type="submit" size="lg" pending={pending}>
              Join event
              {!pending && <ArrowRightIcon />}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
