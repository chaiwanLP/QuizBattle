"use client";

import { useEffect, useState } from "react";

function remainingUntil(endsAt: string | null | undefined): number {
  const endsAtMs = endsAt ? Date.parse(endsAt) : Number.NaN;
  if (!Number.isFinite(endsAtMs)) return 0;
  return Math.max(0, endsAtMs - Date.now());
}

/** Milliseconds left until `endsAt`, refreshed five times a second. */
export function useCountdown(endsAt: string | null | undefined): number {
  const [remaining, setRemaining] = useState(() => remainingUntil(endsAt));

  useEffect(() => {
    const endsAtMs = endsAt ? Date.parse(endsAt) : Number.NaN;
    if (!Number.isFinite(endsAtMs)) return;

    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, endsAtMs - Date.now()));
    }, 200);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  return remaining;
}
