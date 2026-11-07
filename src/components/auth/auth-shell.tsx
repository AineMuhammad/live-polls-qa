import type { ReactNode } from "react";
import { site } from "@/config";
import { Brand } from "../brand";
import { CheckIcon } from "../icons";

const highlights = [
  "Polls, word clouds and ratings that update live",
  "Audience Q&A with upvotes and moderation",
  "A projector-ready presenter view",
];

/** Two-column layout for sign-in pages: a quiet brand panel beside the form. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <aside className="theme-presenter relative hidden overflow-hidden border-r border-border bg-background text-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="backdrop-grid pointer-events-none absolute inset-0" />
        <Brand className="relative" />
        <div className="relative flex max-w-md flex-col gap-8">
          <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">
            Run sessions where every voice is counted.
          </p>
          <ul className="flex flex-col gap-3 text-muted">
            {highlights.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <CheckIcon className="size-3" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[13px] text-muted">{site.tagline}</p>
      </aside>

      <main id="main" className="flex flex-col items-center justify-center gap-10 px-4 py-12 sm:px-6">
        <Brand className="lg:hidden" />
        <div className="flex w-full max-w-sm flex-col gap-8">{children}</div>
      </main>
    </div>
  );
}
