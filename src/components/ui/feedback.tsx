import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "primary" | "success" | "warning" | "danger";

const badgeTones: Record<Tone, string> = {
  neutral: "border-border bg-surface-muted text-muted",
  primary: "border-primary/20 bg-primary-soft text-primary",
  success: "border-success/20 bg-success-soft text-success",
  warning: "border-warning/20 bg-warning-soft text-warning",
  danger: "border-danger/20 bg-danger-soft text-danger",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-medium",
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Small pill with a status dot; pulses while live. */
export function StatusPill({ tone, pulse, children }: { tone: Tone; pulse?: boolean; children: ReactNode }) {
  const dot = { neutral: "bg-muted", primary: "bg-primary", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone];
  return (
    <Badge tone={tone}>
      <span className="relative flex size-1.5" aria-hidden>
        {pulse && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", dot)} />}
        <span className={cn("relative inline-flex size-1.5 rounded-full", dot)} />
      </span>
      {children}
    </Badge>
  );
}

const alertTones = {
  info: "border-primary/25 bg-primary-soft",
  success: "border-success/25 bg-success-soft",
  warning: "border-warning/25 bg-warning-soft",
  danger: "border-danger/25 bg-danger-soft",
} as const;

/** Errors are announced immediately (role=alert); other messages politely (role=status). */
export function Alert({
  tone = "info",
  className,
  children,
}: {
  tone?: keyof typeof alertTones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-[10px] border px-3.5 py-2.5 text-sm text-foreground", alertTones[tone], className)}
    >
      {children}
    </div>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-card border border-border bg-surface shadow-card", className)} {...props} />;
}

/** Card with a titled header row and optional actions. */
export function Panel({
  title,
  titleId,
  description,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  titleId?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={titleId} className="text-[15px] font-semibold tracking-tight">
            {title}
          </h2>
          {description && <p className="text-[13px] text-muted">{description}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

/** Icon in a tinted rounded square. */
export function IconTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary-soft text-primary",
        className,
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-1.5 px-6 py-12 text-center", className)}>
      {icon && <IconTile className="mb-3">{icon}</IconTile>}
      <p className="text-[15px] font-medium text-foreground">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted text-balance">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-[10px] bg-surface-muted", className)} />;
}
