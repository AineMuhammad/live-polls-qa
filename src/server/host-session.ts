import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { AppError } from "@/lib/errors";

export type Host = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
};

export async function getCurrentHost(): Promise<Host | null> {
  // Auth.js generates random values before it reads cookies; mark this as request-time work
  // so Cache Components never tries to prerender it.
  await connection();
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;
  return { id: user.id, email: user.email ?? null, name: user.name ?? null, image: user.image ?? null };
}

/** For pages: sends signed-out visitors to the sign-in page and back here afterwards. */
export async function requireHost(returnTo: string): Promise<Host> {
  const host = await getCurrentHost();
  if (!host) redirect(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`);
  return host;
}

/** For server actions and route handlers: never trust that the UI checked first. */
export async function requireHostForAction(): Promise<Host> {
  const host = await getCurrentHost();
  if (!host) throw new AppError("UNAUTHORIZED", "Your session has expired. Please sign in again.");
  return host;
}
