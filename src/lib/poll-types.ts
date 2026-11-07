export const pollTypes = ["single_choice", "multiple_choice", "word_cloud", "rating"] as const;
export const pollStatuses = ["draft", "open", "closed"] as const;

export type PollType = (typeof pollTypes)[number];
export type PollStatus = (typeof pollStatuses)[number];

export const pollTypeLabels: Record<PollType, string> = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  word_cloud: "Word cloud",
  rating: "Rating (1–5)",
};

export function isChoicePoll(type: PollType): type is "single_choice" | "multiple_choice" {
  return type === "single_choice" || type === "multiple_choice";
}
