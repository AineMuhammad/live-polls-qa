import { cn } from "@/lib/cn";
import { ArrowUpIcon } from "../icons";

export function UpvoteButton({
  count,
  upvoted,
  pending,
  onClick,
}: {
  count: number;
  upvoted: boolean;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={upvoted}
      aria-label={`${upvoted ? "Remove upvote" : "Upvote"} (${count})`}
      className={cn(
        "flex h-fit min-w-11 shrink-0 flex-col items-center gap-0.5 rounded-[10px] border px-2 py-1.5 text-sm font-semibold tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-95 disabled:opacity-60",
        upvoted
          ? "border-primary bg-primary text-on-primary shadow-xs hover:bg-primary-hover"
          : "border-border bg-surface text-foreground shadow-xs hover:border-primary/50 hover:text-primary",
      )}
    >
      <ArrowUpIcon className="size-3.5" />
      {count}
    </button>
  );
}
