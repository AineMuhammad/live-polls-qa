import { StatusPill } from "../ui/feedback";
import type { LiveStatus } from "./use-live-snapshot";

const appearance: Record<LiveStatus, { label: string; tone: "success" | "warning" | "danger"; pulse: boolean }> = {
  connecting: { label: "Connecting…", tone: "warning", pulse: false },
  live: { label: "Live", tone: "success", pulse: true },
  reconnecting: { label: "Reconnecting…", tone: "warning", pulse: false },
  offline: { label: "Offline", tone: "danger", pulse: false },
};

export function LiveStatusBadge({ status }: { status: LiveStatus }) {
  const { label, tone, pulse } = appearance[status];
  return (
    <span role="status" data-status={status} className="inline-flex">
      <StatusPill tone={tone} pulse={pulse}>
        {label}
      </StatusPill>
    </span>
  );
}
