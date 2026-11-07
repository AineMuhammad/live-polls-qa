"use client";

import { useActionState, useRef } from "react";
import { limits } from "@/config";
import { createEventAction } from "@/server/actions/host";
import { PlusIcon } from "../icons";
import { Button } from "../ui/button";
import { Field, Input, Textarea } from "../ui/form";

/** Title + description form. Redirects to the new event on success. */
export function CreateEventForm({ onCancel }: { onCancel?: () => void }) {
  const [state, action, pending] = useActionState(createEventAction, null);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field id="event-title" label="Title" error={state?.fields?.title}>
        {(aria) => (
          <Input {...aria} name="title" maxLength={limits.eventTitleMax} placeholder="Quarterly all-hands" required autoFocus />
        )}
      </Field>
      <Field
        id="event-description"
        label="Description"
        hint="Optional. Shown to attendees when they join."
        error={state?.fields?.description}
      >
        {(aria) => (
          <Textarea {...aria} name="description" rows={2} maxLength={limits.eventDescriptionMax} placeholder="What's this session about?" />
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" pending={pending}>
          Create event
        </Button>
      </div>
    </form>
  );
}

/** "New event" button that opens the form in a native modal dialog (focus trap and Esc built in). */
export function CreateEventDialog() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button onClick={() => dialog.current?.showModal()}>
        <PlusIcon /> New event
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="create-event-heading"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-surface p-0 text-foreground shadow-lift"
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="create-event-heading" className="text-lg font-semibold tracking-tight">
              New event
            </h2>
            <p className="text-sm text-muted">You&rsquo;ll get a join code and QR code to share with your audience.</p>
          </div>
          <CreateEventForm onCancel={() => dialog.current?.close()} />
        </div>
      </dialog>
    </>
  );
}
