import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import { pollStatuses, pollTypes } from "../lib/poll-types";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/* ---------------------------------------------------------------------------
 * Auth.js tables. Property names are dictated by @auth/drizzle-adapter.
 * ------------------------------------------------------------------------- */

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date", withTimezone: true }),
  image: text("image"),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

/* ---------------------------------------------------------------------------
 * App tables
 * ------------------------------------------------------------------------- */

export const pollType = pgEnum("poll_type", pollTypes);
export const pollStatus = pgEnum("poll_status", pollStatuses);

/** Monotonic version stamped on every live snapshot so clients can discard stale ones. */
export const snapshotVersion = pgSequence("snapshot_version");

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    code: text("code").notNull().unique(),
    qaEnabled: boolean("qa_enabled").notNull().default(true),
    createdAt: createdAt(),
  },
  (table) => [index("events_host_id_idx").on(table.hostId, table.createdAt)],
);

/** An anonymous attendee of one event, identified by a hashed browser cookie token. */
export const participants = pgTable(
  "participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    displayName: text("display_name"),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("participants_event_token_idx").on(table.eventId, table.tokenHash)],
);

export const polls = pgTable(
  "polls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    type: pollType("type").notNull(),
    status: pollStatus("status").notNull().default("draft"),
    position: integer("position").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index("polls_event_id_idx").on(table.eventId, table.position),
    // At most one live poll per event, enforced by the database.
    uniqueIndex("polls_one_open_per_event_idx")
      .on(table.eventId)
      .where(sql`${table.status} = 'open'`),
  ],
);

export const pollOptions = pgTable(
  "poll_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    position: integer("position").notNull(),
  },
  (table) => [index("poll_options_poll_id_idx").on(table.pollId, table.position)],
);

/** One row per attendee per poll. The unique index is the one-vote rule. */
export const pollResponses = pgTable(
  "poll_responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    text: text("text"),
    rating: smallint("rating"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("poll_responses_one_per_participant_idx").on(table.pollId, table.participantId),
    check("poll_responses_rating_range", sql`${table.rating} IS NULL OR ${table.rating} BETWEEN 1 AND 5`),
  ],
);

export const pollResponseChoices = pgTable(
  "poll_response_choices",
  {
    responseId: uuid("response_id")
      .notNull()
      .references(() => pollResponses.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => pollOptions.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.responseId, table.optionId] }),
    index("poll_response_choices_option_id_idx").on(table.optionId),
  ],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id").references(() => participants.id, {
      onDelete: "set null",
    }),
    authorName: text("author_name"),
    body: text("body").notNull(),
    isAnswered: boolean("is_answered").notNull().default(false),
    isPinned: boolean("is_pinned").notNull().default(false),
    isHidden: boolean("is_hidden").notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [
    index("questions_event_id_idx").on(table.eventId, table.createdAt),
    index("questions_participant_id_idx").on(table.participantId),
  ],
);

/** Composite primary key = one upvote per attendee per question. */
export const questionUpvotes = pgTable(
  "question_upvotes",
  {
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.questionId, table.participantId] }),
    index("question_upvotes_participant_id_idx").on(table.participantId),
  ],
);

/** Fixed-window counters for rate limiting, shared by every server instance. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});
