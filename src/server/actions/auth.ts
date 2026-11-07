"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { MAGIC_LINK_PROVIDER_ID, signIn, signOut } from "@/auth";
import type { FormState } from "@/lib/action-result";
import { emailSchema, redirectPathSchema } from "@/lib/validation";

export async function signInWithEmailAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? ""));
  if (!email.success) return { fields: { email: email.error.issues[0].message } };
  const redirectTo = redirectPathSchema.parse(formData.get("callbackUrl")?.toString());

  try {
    await signIn(MAGIC_LINK_PROVIDER_ID, { email: email.data, redirectTo, redirect: false });
  } catch (error) {
    if (error instanceof AuthError) {
      console.error("[auth] magic link failed", error);
      return { error: "We couldn't send the sign-in email. Please try again in a moment." };
    }
    throw error;
  }
  // Go straight to our page instead of bouncing through /api/auth/verify-request.
  redirect("/signin/check-email");
}

export async function signInWithGoogleAction(formData: FormData): Promise<void> {
  const redirectTo = redirectPathSchema.parse(formData.get("callbackUrl")?.toString());
  await signIn("google", { redirectTo });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
