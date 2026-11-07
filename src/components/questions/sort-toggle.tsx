import { cn } from "@/lib/cn";
import type { QuestionSort } from "@/lib/question-order";

const options: { value: QuestionSort; label: string }[] = [
  { value: "popular", label: "Popular" },
  { value: "recent", label: "Recent" },
];

export function SortToggle({ value, onChange }: { value: QuestionSort; onChange: (sort: QuestionSort) => void }) {
  return (
    <div role="group" aria-label="Sort questions" className="flex rounded-[10px] border border-border bg-surface-muted p-0.5 text-xs">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-lg px-2.5 py-1 font-medium transition-colors",
            value === option.value ? "bg-surface text-foreground shadow-card" : "text-muted hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
