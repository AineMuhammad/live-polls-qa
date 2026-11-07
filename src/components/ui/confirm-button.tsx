"use client";

import { useState, type ReactNode } from "react";
import { Button } from "./button";

/** Two-step destructive button. Avoids browser confirm() dialogs, which block assistive tech flows. */
export function ConfirmButton({
  children,
  confirmLabel,
  onConfirm,
  pending,
  size = "sm",
}: {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  pending?: boolean;
  size?: "sm" | "md";
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button variant="ghost" size={size} onClick={() => setConfirming(true)} className="text-danger">
        {children}
      </Button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label="Confirm deletion">
      <Button variant="danger" size={size} pending={pending} onClick={onConfirm} autoFocus>
        {confirmLabel}
      </Button>
      <Button variant="ghost" size={size} onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </span>
  );
}
