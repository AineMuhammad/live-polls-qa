import { z } from "zod";
import { limits } from "@/config";
import { isChoicePoll, pollTypes } from "./poll-types";
import { isValidJoinCode, normalizeJoinCode } from "./join-code";

const trimmed = (max: number, label: string) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be ${max} characters or fewer`);

const optionalTrimmed = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

export const idSchema = z.uuid("Invalid id");

export const joinCodeSchema = z
  .string()
  .transform(normalizeJoinCode)
  .refine(isValidJoinCode, "Enter the 6-character code shown by the host");

export const displayNameSchema = optionalTrimmed(limits.displayNameMax, "Name");

export const emailSchema = z.email("Enter a valid email address").trim().toLowerCase();

/** Only same-origin relative paths, so a sign-in link can't redirect off-site. */
export const redirectPathSchema = z
  .string()
  .optional()
  .transform((value) => (value && value.startsWith("/") && !value.startsWith("//") ? value : "/host"));

export const eventInputSchema = z.object({
  title: trimmed(limits.eventTitleMax, "Title"),
  description: optionalTrimmed(limits.eventDescriptionMax, "Description"),
});

export const eventSettingsSchema = eventInputSchema.extend({
  qaEnabled: z.boolean(),
});

export const pollInputSchema = z
  .object({
    question: trimmed(limits.pollQuestionMax, "Question"),
    type: z.enum(pollTypes),
    options: z.array(z.string().trim().max(limits.pollOptionLabelMax, "Options must be 80 characters or fewer")).default([]),
  })
  .transform((poll) => ({
    ...poll,
    options: isChoicePoll(poll.type) ? poll.options.filter((label) => label !== "") : [],
  }))
  .superRefine((poll, ctx) => {
    if (!isChoicePoll(poll.type)) return;
    if (poll.options.length < limits.pollOptionsMin) {
      ctx.addIssue({ code: "custom", path: ["options"], message: `Add at least ${limits.pollOptionsMin} options` });
    }
    if (poll.options.length > limits.pollOptionsMax) {
      ctx.addIssue({ code: "custom", path: ["options"], message: `Use at most ${limits.pollOptionsMax} options` });
    }
    const lower = poll.options.map((label) => label.toLowerCase());
    if (new Set(lower).size !== lower.length) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Options must be unique" });
    }
  });

export type PollInput = z.infer<typeof pollInputSchema>;

export const voteAnswerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("single_choice"), optionId: idSchema }),
  z.object({
    type: z.literal("multiple_choice"),
    optionIds: z
      .array(idSchema)
      .min(1, "Pick at least one option")
      .max(limits.pollOptionsMax)
      .refine((ids) => new Set(ids).size === ids.length, "Each option can only be picked once"),
  }),
  z.object({
    type: z.literal("word_cloud"),
    text: z
      .string()
      .trim()
      .min(1, "Type a word or short phrase")
      .max(limits.wordCloudAnswerMax, `Keep it under ${limits.wordCloudAnswerMax} characters`),
  }),
  z.object({ type: z.literal("rating"), rating: z.number().int().min(1).max(5) }),
]);

export type VoteAnswer = z.infer<typeof voteAnswerSchema>;

export const questionInputSchema = z.object({
  body: z
    .string()
    .trim()
    .min(limits.questionMin, `Questions need at least ${limits.questionMin} characters`)
    .max(limits.questionMax, `Questions must be ${limits.questionMax} characters or fewer`),
  anonymous: z.boolean().default(false),
});

export const questionModerationSchema = z
  .object({
    isAnswered: z.boolean().optional(),
    isPinned: z.boolean().optional(),
    isHidden: z.boolean().optional(),
  })
  .refine((flags) => Object.values(flags).some((value) => value !== undefined), "Nothing to update");

export type QuestionModeration = z.infer<typeof questionModerationSchema>;

/** First error message per field, for showing next to form inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}
