import { createTransport } from "nodemailer";
import { site } from "@/config";
import { serverEnv } from "@/lib/env";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function magicLinkEmail(url: string): { subject: string; text: string; html: string } {
  const host = new URL(url).host;
  const safeUrl = escapeHtml(url);
  return {
    subject: `Sign in to ${site.name}`,
    text: `Sign in to ${site.name} (${host}):\n\n${url}\n\nThis link expires in 15 minutes. If you didn't request it, you can ignore this email.\n`,
    html: `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4f4f5;font-family:system-ui,sans-serif;color:#18181b">
  <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <tr><td>
      <h1 style="margin:0 0 16px;font-size:20px">Sign in to ${escapeHtml(site.name)}</h1>
      <p style="margin:0 0 24px;line-height:1.5">Click the button below to sign in to <strong>${escapeHtml(host)}</strong>.</p>
      <p style="margin:0 0 24px"><a href="${safeUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Sign in</a></p>
      <p style="margin:0;font-size:13px;color:#52525b;line-height:1.5">This link expires in 15 minutes. If you didn't request it, you can ignore this email.</p>
    </td></tr>
  </table>
</body></html>`,
  };
}

/** Sends the Auth.js magic link. Without EMAIL_SERVER in development, prints it to the console instead. */
export async function sendMagicLinkEmail({ to, url }: { to: string; url: string }): Promise<void> {
  const env = serverEnv();
  if (!env.EMAIL_SERVER) {
    if (env.NODE_ENV === "production") {
      throw new Error("EMAIL_SERVER is not configured, so magic-link emails cannot be sent.");
    }
    console.info(`\n[auth] Magic link for ${to}:\n${url}\n`);
    return;
  }

  const { subject, text, html } = magicLinkEmail(url);
  await createTransport(env.EMAIL_SERVER).sendMail({ to, from: env.EMAIL_FROM, subject, text, html });
}
