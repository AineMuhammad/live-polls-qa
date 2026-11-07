import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ArrowLeftIcon, MailIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { IconTile } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <AuthShell>
      <div className="flex flex-col gap-4">
        <IconTile className="size-12">
          <MailIcon className="size-5" />
        </IconTile>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-sm leading-relaxed text-muted">
          We sent you a sign-in link. It expires in 15 minutes, and you can close this tab once you&rsquo;ve opened it.
        </p>
        <p className="text-sm leading-relaxed text-muted">Nothing arrived? Check your spam folder or request a new link.</p>
      </div>
      <ButtonLink href="/signin" variant="secondary" className="self-start">
        <ArrowLeftIcon /> Back to sign in
      </ButtonLink>
    </AuthShell>
  );
}
