/** Brand and copy used across the UI and emails. Rename here to rebrand. */
export const site = {
  name: "Live Polls",
  tagline: "Live polls and Q&A for any audience",
} as const;

/** Product limits in one place, so they are easy to tune. */
export const limits = {
  eventTitleMax: 120,
  eventDescriptionMax: 500,
  displayNameMax: 40,
  pollQuestionMax: 200,
  pollOptionLabelMax: 80,
  pollOptionsMin: 2,
  pollOptionsMax: 10,
  wordCloudAnswerMax: 40,
  questionMin: 3,
  questionMax: 280,
  /** Questions shown in live snapshots; older ones are still exported to CSV. */
  questionsInSnapshot: 300,
} as const;

/**
 * Question submissions per fixed window. The per-IP limit is deliberately generous
 * because a whole venue can share one Wi-Fi IP address.
 */
export const questionRateLimits = {
  perParticipant: { limit: 3, windowSeconds: 60 },
  perIp: { limit: 60, windowSeconds: 60 },
} as const;

export const attendeeCookie = {
  name: "lp_attendee",
  maxAgeSeconds: 60 * 60 * 24 * 365,
} as const;

export const realtime = {
  /** Bursts of changes within this window are coalesced into one snapshot push. */
  debounceMs: 150,
  heartbeatMs: 15_000,
  /** Close streams before Vercel's maxDuration (300s); EventSource reconnects immediately. */
  streamLifetimeMs: 280_000,
  clientRetryMs: 2_000,
} as const;
