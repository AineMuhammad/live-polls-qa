"use client";

import { useState } from "react";
import type { JoinLink } from "@/server/join-link";
import { CheckIcon, CopyIcon } from "../icons";
import { Button } from "../ui/button";
import { Card } from "../ui/feedback";

export function SharePanel({
  code,
  joinLink,
  stats,
}: {
  code: string;
  joinLink: JoinLink;
  stats: { label: string; value: number }[];
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(joinLink.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card className="grid overflow-hidden md:grid-cols-[auto_1fr_auto]">
      <div className="flex items-center justify-center border-b border-border bg-surface-muted/50 p-6 md:border-r md:border-b-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL, nothing to optimize */}
        <img
          src={joinLink.qrDataUrl}
          alt={`QR code linking to ${joinLink.displayUrl}`}
          width={136}
          height={136}
          className="size-34 rounded-xl border border-border bg-white p-2 shadow-xs"
        />
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-4 p-6 text-center md:text-left">
        <div className="flex flex-col gap-1">
          <p className="text-[13px] text-muted">
            Join at <span className="font-medium text-foreground">{joinLink.displayHost}</span> with code
          </p>
          <p className="font-mono text-4xl font-semibold tracking-[0.18em] sm:text-5xl" data-testid="join-code">
            {code}
          </p>
        </div>
        <div className="flex flex-col items-center gap-2 sm:flex-row md:items-start">
          <code className="max-w-full truncate rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 font-mono text-xs text-muted">
            {joinLink.displayUrl}
          </code>
          <Button size="sm" variant="secondary" onClick={copy}>
            {copied ? <CheckIcon className="size-4 text-success" /> : <CopyIcon />}
            {copied ? "Copied" : "Copy link"}
          </Button>
          <span className="sr-only" role="status">
            {copied ? "Join link copied to clipboard" : ""}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-3 border-t border-border md:grid-cols-1 md:border-t-0 md:border-l">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`flex flex-col gap-0.5 px-6 py-4 md:min-w-44 md:justify-center ${index > 0 ? "border-l border-border md:border-t md:border-l-0" : ""}`}
          >
            <dt className="text-xs text-muted">{stat.label}</dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
