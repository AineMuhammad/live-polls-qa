"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import type { EventSnapshot } from "@/lib/snapshot-types";

/** Runs a host server action, applies the returned snapshot and tracks pending/error state. */
export function useHostAction(onSnapshot: (snapshot: EventSnapshot) => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  function run(action: () => Promise<ActionResult<EventSnapshot>>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        onSnapshot(result.data);
        setError(null);
        setFields({});
        onSuccess?.();
      } else {
        setError(result.error);
        setFields(result.fields ?? {});
      }
    });
  }

  return { run, pending, error, fields };
}
