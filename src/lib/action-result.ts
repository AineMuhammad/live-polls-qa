import type { AppErrorCode } from "./errors";

/** What every server action returns to the client. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: AppErrorCode; fields?: Record<string, string> };

/** Initial state for forms driven by useActionState. */
export type FormState = { error?: string; fields?: Record<string, string> } | null;
