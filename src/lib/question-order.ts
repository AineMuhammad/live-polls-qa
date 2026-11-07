export type SortableQuestion = {
  isPinned: boolean;
  isAnswered: boolean;
  upvotes: number;
  createdAt: string;
};

export type QuestionSort = "popular" | "recent";

/** Pinned first, answered last; within each group by votes (popular) or by time (recent). */
export function sortQuestions<T extends SortableQuestion>(questions: T[], sort: QuestionSort): T[] {
  return [...questions].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    if (a.isAnswered !== b.isAnswered) return a.isAnswered ? 1 : -1;
    if (sort === "popular" && a.upvotes !== b.upvotes) return b.upvotes - a.upvotes;
    return b.createdAt.localeCompare(a.createdAt);
  });
}
