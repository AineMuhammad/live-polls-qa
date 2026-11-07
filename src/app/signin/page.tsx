import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForms } from "@/components/auth/sign-in-forms";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { isGoogleAuthEnabled } from "@/lib/env";
import { redirectPathSchema } from "@/lib/validation";
import { getCurrentHost } from "@/server/host-session";

export const metadata: Metadata = { title: "Sign in" };

const authErrors: Record<string, string> = {
  Verification: "That sign-in link has expired or was already used. Request a new one below.",
  OAuthAccountNotLinked: "This email is already linked to another sign-in method. Use the one you used before.",
  AccessDenied: "Access was denied. Please try again.",
};

export default function SignInPage({ searchParams }: PageProps<"/signin">) {
  return (
    <AuthShell>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to host</h1>
        <p className="text-sm text-muted">Create events, run live polls and moderate audience questions.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-40" />}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
      <p className="border-t border-border pt-6 text-[13px] text-muted">
        Joining as an attendee? You don&rsquo;t need an account, just the event code from the host.
      </p>
    </AuthShell>
  );
}

async function SignInContent({ searchParams }: Pick<PageProps<"/signin">, "searchParams">) {
  const params = await searchParams;
  const callbackUrl = redirectPathSchema.parse(typeof params.callbackUrl === "string" ? params.callbackUrl : undefined);
  if (await getCurrentHost()) redirect(callbackUrl);

  const errorCode = typeof params.error === "string" ? params.error : null;
  return (
    <div className="flex flex-col gap-4">
      {errorCode && <Alert tone="danger">{authErrors[errorCode] ?? "Sign-in failed. Please try again."}</Alert>}
      <SignInForms callbackUrl={callbackUrl} googleEnabled={isGoogleAuthEnabled()} />
    </div>
  );
}
