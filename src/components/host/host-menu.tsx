import { signOutAction } from "@/server/actions/auth";
import { getCurrentHost } from "@/server/host-session";
import { Button, ButtonLink } from "../ui/button";

export async function HostMenu() {
  const host = await getCurrentHost();
  if (!host) {
    return (
      <ButtonLink href="/signin" size="sm" variant="secondary">
        Sign in
      </ButtonLink>
    );
  }

  const label = host.name ?? host.email ?? "Host";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="hidden min-w-0 items-center gap-2.5 sm:flex" title={host.email ?? undefined}>
        <span
          aria-hidden
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-xs font-semibold uppercase"
        >
          {label.charAt(0)}
        </span>
        <span className="truncate text-[13px] font-medium">{label}</span>
      </span>
      <span aria-hidden className="hidden h-5 w-px bg-border sm:block" />
      <form action={signOutAction}>
        <Button type="submit" size="sm" variant="ghost">
          Sign out
        </Button>
      </form>
    </div>
  );
}
