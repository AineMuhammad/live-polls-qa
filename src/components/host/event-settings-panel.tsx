"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { limits } from "@/config";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { deleteEventAction, updateEventSettingsAction } from "@/server/actions/host";
import { SettingsIcon } from "../icons";
import { Button } from "../ui/button";
import { ConfirmButton } from "../ui/confirm-button";
import { Alert } from "../ui/feedback";
import { Checkbox, Field, Input, Textarea } from "../ui/form";
import { useHostAction } from "./use-host-action";

type EventInfo = EventSnapshot["event"];

/** "Settings" button that opens event settings in a native modal dialog. */
export function EventSettingsDialog({ event, onSnapshot }: { event: EventInfo; onSnapshot: (snapshot: EventSnapshot) => void }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <>
      <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SettingsIcon /> Settings
      </Button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="event-settings-heading"
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-border bg-surface p-0 text-foreground shadow-lift"
      >
        {/* Mounted only while open so the form always starts from the latest values. */}
        {open && <SettingsForm event={event} onSnapshot={onSnapshot} onClose={() => setOpen(false)} />}
      </dialog>
    </>
  );
}

function SettingsForm({
  event,
  onSnapshot,
  onClose,
}: {
  event: EventInfo;
  onSnapshot: (snapshot: EventSnapshot) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description ?? "");
  const [qaEnabled, setQaEnabled] = useState(event.qaEnabled);
  const save = useHostAction(onSnapshot);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    save.run(() => updateEventSettingsAction(event.id, { title, description, qaEnabled }), onClose);
  }

  function remove() {
    startDelete(async () => {
      // Redirects to the dashboard on success.
      const result = await deleteEventAction(event.id);
      if (!result.ok) setDeleteError(result.error);
    });
  }

  return (
    <div className="flex flex-col">
      <form onSubmit={submit} className="flex flex-col gap-5 p-6" noValidate>
        <div className="flex flex-col gap-1">
          <h2 id="event-settings-heading" className="text-lg font-semibold tracking-tight">
            Event settings
          </h2>
          <p className="text-sm text-muted">Changes appear for attendees immediately.</p>
        </div>
        <Field id="settings-title" label="Title" error={save.fields.title}>
          {(aria) => <Input {...aria} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={limits.eventTitleMax} />}
        </Field>
        <Field id="settings-description" label="Description" hint="Optional." error={save.fields.description}>
          {(aria) => (
            <Textarea
              {...aria}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={limits.eventDescriptionMax}
            />
          )}
        </Field>
        <div className="rounded-xl border border-border bg-surface-muted/50 px-4 py-3">
          <Checkbox label="Accept audience questions" checked={qaEnabled} onChange={(e) => setQaEnabled(e.target.checked)} />
        </div>
        {save.error && <Alert tone="danger">{save.error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" pending={save.pending}>
            Save changes
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-3 border-t border-border bg-danger-soft/40 p-6">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-danger">Delete event</h3>
          <p className="text-[13px] text-muted">Removes all polls, votes and questions. This can&rsquo;t be undone.</p>
        </div>
        <div>
          <ConfirmButton confirmLabel="Delete forever" onConfirm={remove} pending={deleting}>
            Delete event
          </ConfirmButton>
        </div>
        {deleteError && <Alert tone="danger">{deleteError}</Alert>}
      </div>
    </div>
  );
}
