"use client";

import { Button, ButtonLink } from "./ui/button";

/** Shared body for error boundaries. Server error details are never shown to users. */
export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-16 text-center">
      <div className="flex flex-col items-center gap-3">
        <p className="font-mono text-sm tracking-widest text-danger">Error</p>
        <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="max-w-sm text-muted text-balance">Please try again. If it keeps happening, reload the page.</p>
        {digest && <p className="font-mono text-xs text-muted">Reference: {digest}</p>}
      </div>
      <div className="flex gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Home
        </ButtonLink>
      </div>
    </main>
  );
}
