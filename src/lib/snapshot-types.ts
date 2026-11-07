import type { PollStatus, PollType } from "./poll-types";
import type { PollResult } from "./results";

/** "host" sees every poll and hidden questions; "public" is what attendees and the room see. */
export type Audience = "host" | "public";

export type PollView = {
  id: string;
  question: string;
  type: PollType;
  status: PollStatus;
  position: number;
  openedAt: string | null;
  options: { id: string; label: string }[];
  results: PollResult;
};

export type QuestionView = {
  id: string;
  body: string;
  authorName: string | null;
  upvotes: number;
  isAnswered: boolean;
  isPinned: boolean;
  isHidden: boolean;
  createdAt: string;
};

/** The complete live state of an event, pushed over SSE. JSON-serializable. */
export type EventSnapshot = {
  version: number;
  audience: Audience;
  event: {
    id: string;
    code: string;
    title: string;
    description: string | null;
    qaEnabled: boolean;
  };
  participantCount: number;
  activePoll: PollView | null;
  /** Every poll, in order. Empty for the public audience. */
  polls: PollView[];
  questions: QuestionView[];
};
