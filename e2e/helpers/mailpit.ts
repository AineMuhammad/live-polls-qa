export function mailpitUrl(): string {
  return process.env.MAILPIT_URL ?? "http://localhost:8025";
}

type MailpitSearch = { messages: { ID: string }[] | null };
type MailpitMessage = { Text: string };

/** Polls the Mailpit inbox for the newest magic link sent to `to`. */
export async function waitForMagicLink(to: string, timeoutMs = 15_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(`${mailpitUrl()}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await search.json()) as MailpitSearch;
    if (messages?.length) {
      const message = (await (await fetch(`${mailpitUrl()}/api/v1/message/${messages[0].ID}`)).json()) as MailpitMessage;
      const link = message.Text.match(/https?:\/\/\S+\/api\/auth\/callback\/nodemailer\S+/)?.[0];
      if (link) return link;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No magic link email for ${to} arrived in Mailpit`);
}
