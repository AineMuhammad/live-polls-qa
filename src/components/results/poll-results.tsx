import { cn } from "@/lib/cn";
import { pluralize } from "@/lib/format";
import { wordWeight, type ChoiceResult, type PollResult, type RatingResult, type WordCloudResult } from "@/lib/results";

type Size = "default" | "presenter";

/** Read-only visualization of a poll's results, used by attendees, hosts and the projector. */
export function PollResults({ results, size = "default" }: { results: PollResult; size?: Size }) {
  return (
    <div className={cn("flex flex-col", size === "presenter" ? "gap-6" : "gap-4")}>
      {results.kind === "choice" && <ChoiceBars results={results} size={size} />}
      {results.kind === "word_cloud" && <WordCloud results={results} size={size} />}
      {results.kind === "rating" && <RatingBars results={results} size={size} />}
      <p className={cn("tabular-nums text-muted", size === "presenter" ? "text-xl" : "text-[13px]")}>
        {pluralize(results.totalResponses, "response")}
      </p>
    </div>
  );
}

function Bar({
  label,
  count,
  percent,
  leading,
  size,
}: {
  label: string;
  count: number;
  percent: number;
  leading: boolean;
  size: Size;
}) {
  const big = size === "presenter";
  return (
    <li className={cn("flex flex-col", big ? "gap-3" : "gap-1.5")}>
      <div className={cn("flex items-baseline justify-between gap-4", big ? "text-3xl" : "text-sm")}>
        <span className={cn("break-words", leading ? "font-semibold text-foreground" : "font-medium text-foreground/85")}>
          {label}
        </span>
        <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
          <span className={cn("text-muted", big ? "text-xl" : "text-xs")} aria-hidden>
            {count}
          </span>
          <span className={cn("font-semibold", leading ? "text-foreground" : "text-muted")}>{percent}%</span>
          <span className="sr-only">({pluralize(count, "vote")})</span>
        </span>
      </div>
      <div className={cn("overflow-hidden rounded-full bg-surface-muted", big ? "h-4" : "h-2")} aria-hidden>
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            leading ? "bg-primary" : "bg-primary/45",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </li>
  );
}

function ChoiceBars({ results, size }: { results: ChoiceResult; size: Size }) {
  const top = Math.max(0, ...results.options.map((option) => option.count));
  return (
    <ul className={cn("flex flex-col", size === "presenter" ? "gap-8" : "gap-3.5")}>
      {results.options.map((option) => (
        <Bar
          key={option.id}
          label={option.label}
          count={option.count}
          percent={option.percent}
          leading={top > 0 && option.count === top}
          size={size}
        />
      ))}
    </ul>
  );
}

const wordSizes = {
  default: ["text-sm", "text-base", "text-lg", "text-xl", "text-2xl"],
  presenter: ["text-2xl", "text-3xl", "text-5xl", "text-6xl", "text-8xl"],
} as const;

const wordTones = ["text-muted", "text-foreground/70", "text-foreground", "text-primary/80", "text-primary"] as const;

function WordCloud({ results, size }: { results: WordCloudResult; size: Size }) {
  if (results.words.length === 0) {
    return <p className={cn("text-muted", size === "presenter" ? "text-2xl" : "text-sm")}>No answers yet.</p>;
  }
  const max = results.words[0].count;
  return (
    <ul
      className={cn(
        "flex flex-wrap items-baseline justify-center gap-x-5 gap-y-2 rounded-xl bg-surface-muted/60 px-4 py-6",
        size === "presenter" && "gap-x-10 gap-y-6 bg-transparent py-10",
      )}
      aria-label="Word cloud answers"
    >
      {results.words.map((word) => {
        const weight = wordWeight(word.count, max);
        return (
          <li
            key={word.text}
            className={cn(
              wordSizes[size][weight - 1],
              wordTones[weight - 1],
              weight >= 4 ? "font-semibold tracking-tight" : "font-medium",
            )}
          >
            {word.text}
            <span className="sr-only"> ({pluralize(word.count, "answer")})</span>
          </li>
        );
      })}
    </ul>
  );
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("relative inline-block leading-none tracking-[0.15em]", className)} aria-hidden>
      <span className="text-surface-muted [-webkit-text-stroke:1px_var(--border-strong)]">★★★★★</span>
      <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-primary" style={{ width: `${(value / 5) * 100}%` }}>
        ★★★★★
      </span>
    </span>
  );
}

function RatingBars({ results, size }: { results: RatingResult; size: Size }) {
  const big = size === "presenter";
  const top = Math.max(0, ...results.distribution.map((entry) => entry.count));
  return (
    <div className={cn("flex flex-col", big ? "gap-8" : "gap-4")}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
        <p className={cn("leading-none font-semibold tracking-tight tabular-nums", big ? "text-8xl" : "text-4xl")}>
          {results.average === null ? "–" : results.average.toFixed(1)}
        </p>
        <div className={cn("flex flex-col gap-1", big ? "pb-2" : "pb-0.5")}>
          <Stars value={results.average ?? 0} className={big ? "text-3xl" : "text-base"} />
          <span className={cn("text-muted", big ? "text-xl" : "text-xs")}>average out of 5</span>
        </div>
      </div>
      <ul className={cn("flex flex-col", big ? "gap-5" : "gap-2.5")}>
        {[...results.distribution].reverse().map((entry) => (
          <Bar
            key={entry.value}
            label={`${entry.value} ★`}
            count={entry.count}
            percent={entry.percent}
            leading={top > 0 && entry.count === top}
            size={size}
          />
        ))}
      </ul>
    </div>
  );
}
