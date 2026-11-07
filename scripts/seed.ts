/**
 * Seeds realistic demo data. Safe to re-run: it replaces the demo events each time.
 *
 *   npm run db:seed
 *
 * Then sign in with the demo host email (default demo@example.com) and open the
 * magic link from Mailpit at http://localhost:8025.
 */
import { inArray } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import { events, participants, users } from "../src/db/schema";
import { createEvent } from "../src/server/events";
import { createPoll, closePoll, openPoll } from "../src/server/polls";
import { moderateQuestion, submitQuestion, toggleUpvote } from "../src/server/questions";
import { buildSnapshot } from "../src/server/snapshot";
import { castVote } from "../src/server/votes";

const HOST_EMAIL = process.env.SEED_HOST_EMAIL ?? "demo@example.com";
const DEMO_CODES = ["TEAM26", "DSGN42"];

const NAMES = [
  "Priya", "Marcus", "Sofia", "Kenji", "Amara", "Lucas", null, "Hannah", "Diego", "Zara",
  null, "Tomás", "Mei", "Oliver", "Fatima", null, "Noah", "Ingrid", "Kwame", "Elena",
  "Arjun", null, "Chloe", "Mateo", "Yuki", "Grace", null, "Samuel", "Leila", "Jonas",
  "Aisha", "Ben", null, "Nadia", "Felix", "Rosa", "Ivan", null, "Maya", "Theo",
  "Sana", "Hugo", null, "Lina", "Omar", "Clara", "Ravi", "Ada",
];

/** Deterministic pseudo-random numbers so every seed run looks the same. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}
const random = seededRandom(2026);
const pickWeighted = <T,>(items: T[], weights: number[]) => {
  let roll = random() * weights.reduce((sum, weight) => sum + weight, 0);
  return items[weights.findIndex((weight) => (roll -= weight) < 0)] ?? items[0];
};

async function main() {
  const [host] = await db
    .insert(users)
    .values({ email: HOST_EMAIL, name: "Demo Host", emailVerified: new Date() })
    .onConflictDoUpdate({ target: users.email, set: { name: "Demo Host" } })
    .returning();

  await db.delete(events).where(inArray(events.code, DEMO_CODES));

  // --- Main demo: a company all-hands with every feature in use -----------------
  const allHands = await createEvent(
    host.id,
    { title: "Q4 All-Hands", description: "Quarterly company update. Ask anything, vote on what we cover first." },
    () => DEMO_CODES[0],
  );

  const attendees = await db
    .insert(participants)
    .values(NAMES.map((displayName, index) => ({ eventId: allHands.id, tokenHash: `seed-${index}`, displayName })))
    .returning();

  const priorities = await createPoll(host.id, allHands.id, {
    question: "Which topic should we dig into first?",
    type: "single_choice",
    options: ["Product roadmap", "Hiring plans", "Customer wins", "Engineering culture"],
  });
  const sessions = await createPoll(host.id, allHands.id, {
    question: "Which afternoon sessions are you joining?",
    type: "multiple_choice",
    options: ["Design systems workshop", "Scaling Postgres", "AI in customer support", "Leadership AMA"],
  });
  const oneWord = await createPoll(host.id, allHands.id, {
    question: "Describe this quarter in one word",
    type: "word_cloud",
    options: [],
  });
  await createPoll(host.id, allHands.id, { question: "How useful was today's all-hands?", type: "rating", options: [] });

  const optionsOf = async (pollId: string) =>
    (await buildSnapshot(allHands.id, "host"))!.polls.find((poll) => poll.id === pollId)!.options.map((o) => o.id);

  // Closed: multiple choice
  await openPoll(host.id, sessions.id);
  const sessionOptions = await optionsOf(sessions.id);
  for (const attendee of attendees.slice(0, 38)) {
    const picks = sessionOptions.filter((_, index) => random() < [0.55, 0.4, 0.6, 0.35][index]);
    await castVote({
      eventId: allHands.id,
      participantId: attendee.id,
      pollId: sessions.id,
      answer: { type: "multiple_choice", optionIds: picks.length ? picks : [sessionOptions[0]] },
    });
  }
  await closePoll(host.id, sessions.id);

  // Closed: word cloud
  await openPoll(host.id, oneWord.id);
  const words = ["Momentum", "Busy", "Exciting", "Growth", "Focused", "Intense", "Rewarding", "Chaotic", "Fun", "Learning"];
  for (const attendee of attendees.slice(4, 40)) {
    await castVote({
      eventId: allHands.id,
      participantId: attendee.id,
      pollId: oneWord.id,
      answer: { type: "word_cloud", text: pickWeighted(words, [9, 6, 6, 5, 4, 3, 3, 2, 2, 2]) },
    });
  }
  await closePoll(host.id, oneWord.id);

  // Live: single choice, left open so the presenter view has something to show
  await openPoll(host.id, priorities.id);
  const priorityOptions = await optionsOf(priorities.id);
  for (const attendee of attendees.slice(0, 42)) {
    await castVote({
      eventId: allHands.id,
      participantId: attendee.id,
      pollId: priorities.id,
      answer: { type: "single_choice", optionId: pickWeighted(priorityOptions, [16, 11, 8, 7]) },
    });
  }

  const questionSeeds: { body: string; by: number; anonymous?: boolean; upvotes: number; flags?: Parameters<typeof moderateQuestion>[2] }[] = [
    { body: "Will the mobile app ship before the end of the year?", by: 1, upvotes: 24, flags: { isPinned: true } },
    { body: "How are we thinking about hybrid work in the new office?", by: 3, upvotes: 19 },
    { body: "What's the plan for the engineering career ladder?", by: 8, anonymous: true, upvotes: 15 },
    { body: "Can you share more about the enterprise deal that closed last month?", by: 12, upvotes: 11 },
    { body: "Are we hiring in Europe next year?", by: 17, upvotes: 9, flags: { isAnswered: true } },
    { body: "Any update on the parental leave policy review?", by: 22, anonymous: true, upvotes: 7 },
    { body: "Which customer requests are we saying no to, and why?", by: 25, upvotes: 5 },
    { body: "Will slides from today be shared afterwards?", by: 31, upvotes: 2 },
    { body: "Get 10k followers fast!!! visit my profile", by: 36, upvotes: 0, flags: { isHidden: true } },
  ];

  for (const seed of questionSeeds) {
    const { id } = await submitQuestion({
      eventId: allHands.id,
      participantId: attendees[seed.by].id,
      ip: null,
      body: seed.body,
      anonymous: Boolean(seed.anonymous),
    });
    for (const voter of attendees.slice(0, seed.upvotes)) {
      await toggleUpvote({ eventId: allHands.id, participantId: voter.id, questionId: id });
    }
    if (seed.flags) await moderateQuestion(host.id, id, seed.flags);
  }

  // --- Second, fresh event: shows the empty states ------------------------------
  await createEvent(
    host.id,
    { title: "Design Guild Meetup", description: "Monthly show-and-tell for designers and front-end folks." },
    () => DEMO_CODES[1],
  );

  console.log(`Seeded demo data.
  Host email: ${HOST_EMAIL} (sign in via magic link; locally the email lands in Mailpit at http://localhost:8025)
  Attendee links: /e/${DEMO_CODES[0]} (busy all-hands) and /e/${DEMO_CODES[1]} (empty event)`);
}

try {
  await main();
} finally {
  await closeDb();
}
