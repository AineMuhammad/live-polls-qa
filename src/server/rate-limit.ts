import { sql } from "drizzle-orm";
import type { Queryable } from "@/db";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Fixed-window counter stored in Postgres, so the limit holds across every server
 * instance without Redis. A single upsert keeps concurrent requests race-free.
 */
export async function consumeRateLimit(
  db: Queryable,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const window = sql`make_interval(secs => ${windowSeconds}::double precision)`;
  const [row] = await db.execute<{ count: number; retry_after: number }>(sql`
    insert into rate_limits as rl (key, window_started_at, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rl.window_started_at <= now() - ${window} then 1 else rl.count + 1 end,
      window_started_at = case when rl.window_started_at <= now() - ${window} then now() else rl.window_started_at end
    returning
      count,
      greatest(1, ceil(extract(epoch from (window_started_at + ${window} - now()))))::int as retry_after
  `);

  const count = Number(row.count);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Number(row.retry_after),
  };
}
