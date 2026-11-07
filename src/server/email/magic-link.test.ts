import { describe, expect, it } from "vitest";
import { magicLinkEmail } from "./magic-link";

describe("magicLinkEmail", () => {
  it("includes the link in both parts and escapes it in HTML", () => {
    const url = "https://polls.example.com/api/auth/callback/nodemailer?token=abc&email=a%40b.c";
    const email = magicLinkEmail(url);

    expect(email.subject).toBe("Sign in to Live Polls");
    expect(email.text).toContain(url);
    expect(email.html).toContain("token=abc&#38;email=a%40b.c");
    expect(email.html).not.toContain("token=abc&email");
    expect(email.html).toContain("polls.example.com");
  });
});
