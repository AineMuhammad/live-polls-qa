import type { ReactNode } from "react";

/** Page title block: optional eyebrow (breadcrumb), title, description and right-aligned actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow}
        <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-[28px] sm:leading-9">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-muted">{description}</p>}
        {meta && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
