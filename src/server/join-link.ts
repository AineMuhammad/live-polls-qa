import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { serverEnv } from "@/lib/env";

export type JoinLink = {
  /** Full URL encoded in the QR code. */
  url: string;
  /** Short form shown on screen, e.g. "polls.example.com/e/TEAM26". */
  displayUrl: string;
  /** Host part only, for "Go to polls.example.com and enter code …". */
  displayHost: string;
  qrDataUrl: string;
};

async function baseUrl(): Promise<string> {
  const configured = serverEnv().APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function getJoinLink(code: string): Promise<JoinLink> {
  const url = `${await baseUrl()}/e/${code}`;
  const parsed = new URL(url);
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return {
    url,
    displayUrl: `${parsed.host}${parsed.pathname}`,
    displayHost: parsed.host,
    qrDataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}
