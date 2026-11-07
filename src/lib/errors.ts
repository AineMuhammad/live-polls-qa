export type AppErrorCode =
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "VALIDATION"
  | "POLL_NOT_OPEN"
  | "POLL_LOCKED"
  | "ALREADY_VOTED"
  | "QA_CLOSED"
  | "RATE_LIMITED"
  | "NOT_JOINED";

/** An expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error && "cause" in error ? error.cause : undefined;
  return [error, cause].some(
    (candidate) => typeof candidate === "object" && candidate !== null && "code" in candidate && candidate.code === "23505",
  );
}
