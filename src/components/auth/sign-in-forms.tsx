"use client";

import { useActionState } from "react";
import { signInWithEmailAction, signInWithGoogleAction } from "@/server/actions/auth";
import { Button } from "../ui/button";
import { Alert } from "../ui/feedback";
import { Field, Input } from "../ui/form";

export function SignInForms({ callbackUrl, googleEnabled }: { callbackUrl: string; googleEnabled: boolean }) {
  const [state, action, pending] = useActionState(signInWithEmailAction, null);

  return (
    <div className="flex flex-col gap-5">
      {googleEnabled && (
        <>
          <form action={signInWithGoogleAction}>
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <Button type="submit" variant="secondary" size="lg" className="w-full">
              <GoogleMark />
              Continue with Google
            </Button>
          </form>
          <div className="flex items-center gap-3 text-xs text-muted" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            or continue with email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <Field id="email" label="Email" error={state?.fields?.email}>
          {(aria) => (
            <Input {...aria} name="email" type="email" autoComplete="email" placeholder="you@company.com" required />
          )}
        </Field>
        {state?.error && <Alert tone="danger">{state.error}</Alert>}
        <Button type="submit" size="lg" pending={pending}>
          Email me a sign-in link
        </Button>
      </form>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.2 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
    </svg>
  );
}
