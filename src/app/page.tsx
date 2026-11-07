import { Brand } from "@/components/brand";
import { ArrowUpIcon, ChartIcon, ChatIcon, DownloadIcon, ExpandIcon, PinIcon, QrIcon, ShieldIcon } from "@/components/icons";
import { JoinCodeForm } from "@/components/join-code-form";
import { PollResults } from "@/components/results/poll-results";
import { ButtonLink } from "@/components/ui/button";
import { Badge, IconTile, StatusPill } from "@/components/ui/feedback";
import { site } from "@/config";
import { buildChoiceResult } from "@/lib/results";

const features = [
  { icon: ChartIcon, title: "Four poll formats", text: "Single and multiple choice, word clouds and 1–5 ratings, opened and closed live." },
  { icon: ChatIcon, title: "Moderated Q&A", text: "Upvotes surface the best questions. Pin, answer or hide with one click." },
  { icon: ExpandIcon, title: "Presenter view", text: "A full-screen, projector-ready stage that updates the moment votes land." },
  { icon: QrIcon, title: "Join in seconds", text: "Scan a QR code or type a short code. No app, no account, no friction." },
  { icon: ShieldIcon, title: "Fair by design", text: "One vote per person, enforced by the database, with built-in rate limits." },
  { icon: DownloadIcon, title: "Export anytime", text: "Download results and questions as CSV for your follow-up and reports." },
];

const previewOptions = [
  { id: "roadmap", label: "Product roadmap" },
  { id: "hiring", label: "Hiring plans" },
  { id: "customers", label: "Customer wins" },
];
const previewResults = buildChoiceResult(
  previewOptions,
  new Map([
    ["roadmap", 58],
    ["hiring", 27],
    ["customers", 33],
  ]),
  118,
  "single",
);

export default function HomePage() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div aria-hidden className="backdrop-grid pointer-events-none absolute inset-x-0 top-0 h-[640px]" />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Brand />
        <nav aria-label="Main" className="flex items-center gap-2">
          <ButtonLink href="/host" variant="ghost" size="sm" className="hidden sm:inline-flex">
            Host sign in
          </ButtonLink>
          <ButtonLink href="/host" size="sm">
            <span className="sm:hidden">Host sign in</span>
            <span className="hidden sm:inline">Create an event</span>
          </ButtonLink>
        </nav>
      </header>

      <main id="main" className="relative flex flex-1 flex-col">
        <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-10 px-4 pt-14 pb-20 sm:px-6 sm:pt-20">
          <div className="flex max-w-3xl flex-col items-center gap-6 text-center">
            <StatusPill tone="primary" pulse>
              Live polls · Q&amp;A · Word clouds
            </StatusPill>
            <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
              Hear from every
              <br className="hidden sm:block" /> person in the room.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted text-balance">
              {site.tagline}. Attendees join from their phone with a short code. Results appear on screen the moment
              they vote.
            </p>
          </div>

          <div className="w-full max-w-md rounded-2xl border border-border bg-surface/90 p-2 shadow-lift backdrop-blur">
            <div className="rounded-xl border border-border bg-surface p-5">
              <JoinCodeForm />
            </div>
            <p className="px-3 pt-2.5 pb-1 text-center text-[13px] text-muted">
              No app or account needed to take part.
            </p>
          </div>
        </section>

        <section aria-label="Product preview" className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid items-start gap-3 rounded-[20px] border border-border bg-surface-muted/50 p-2 sm:p-3 lg:grid-cols-5">
            <div className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6 shadow-card lg:col-span-3">
              <div className="flex items-center justify-between gap-3">
                <StatusPill tone="success" pulse>
                  Live poll
                </StatusPill>
                <span className="font-mono text-xs tracking-widest text-muted">#TEAM26</span>
              </div>
              <p className="text-xl font-semibold tracking-tight">Which topic should we dig into first?</p>
              <PollResults results={previewResults} />
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-6 shadow-card lg:col-span-2">
              <p className="text-[13px] font-medium text-muted">Top questions</p>
              {[
                { body: "Will the mobile app ship before the end of the year?", by: "Marcus", votes: 24, pinned: true },
                { body: "How are we thinking about hybrid work in the new office?", by: "Kenji", votes: 19 },
                { body: "What's the plan for the engineering career ladder?", by: "Anonymous", votes: 15 },
              ].map((question) => (
                <div
                  key={question.body}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 ${question.pinned ? "border-primary/40 bg-primary-soft/40" : "border-border"}`}
                >
                  <span className="flex min-w-10 flex-col items-center rounded-lg border border-border bg-surface px-1.5 py-1 text-xs font-semibold tabular-nums">
                    <ArrowUpIcon className="size-3.5 text-muted" />
                    {question.votes}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    {question.pinned && (
                      <Badge tone="primary" className="self-start">
                        <PinIcon className="size-3" /> Pinned
                      </Badge>
                    )}
                    <p className="text-sm leading-snug">{question.body}</p>
                    <p className="text-xs text-muted">{question.by}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="features-heading" className="border-t border-border bg-surface">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 sm:px-6">
            <div className="flex max-w-2xl flex-col gap-3">
              <p className="text-[13px] font-medium text-primary">Everything for live sessions</p>
              <h2 id="features-heading" className="text-3xl font-semibold tracking-tight text-balance">
                Built for all-hands, classrooms, conferences and webinars.
              </h2>
            </div>
            <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex flex-col gap-3">
                  <IconTile>
                    <Icon className="size-[18px]" />
                  </IconTile>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm leading-relaxed text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-[13px] text-muted sm:flex-row sm:px-6">
          <Brand className="text-sm" />
          <p>Live audience engagement, self-hosted.</p>
        </div>
      </footer>
    </div>
  );
}
