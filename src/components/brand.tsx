import Link from "next/link";
import { site } from "@/config";
import { cn } from "@/lib/cn";
import { LogoMark } from "./icons";

export function Brand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-lg text-[15px] font-semibold tracking-tight text-foreground", className)}
    >
      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-ink text-on-ink shadow-xs">
        <LogoMark className="size-3.5" />
      </span>
      {site.name}
    </Link>
  );
}
