"use client";

import { useEffect, useState } from "react";

import { eventInstant, todayIn, type CountdownData } from "../lib/designs";

/** Spoločné počítanie odpočtu pre plagát zo šablóny aj voľný plagát. */

const DEMO = { d: 128, h: 9, m: 41, s: 27 };
export type Parts = { d: number; h: number; m: number; s: number };
export type Phase = "before" | "today" | "after";

export function useNow(enabled: boolean): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [enabled]);
  return now;
}

export function computeParts(data: CountdownData, now: number | null): { phase: Phase; parts: Parts | null; since: number } {
  if (!data.date) return { phase: "before", parts: DEMO, since: 0 };
  if (now == null) return { phase: "before", parts: null, since: 0 };
  const target = eventInstant(data.date, data.time, data.timeZone).getTime();
  const diff = target - now;
  const isToday = todayIn(data.timeZone, now) === data.date;
  if (diff <= 0) {
    if (isToday) return { phase: "today", parts: null, since: 0 };
    return { phase: "after", parts: null, since: Math.floor(-diff / 86_400_000) };
  }
  return {
    phase: "before",
    parts: {
      d: Math.floor(diff / 86_400_000),
      h: Math.floor(diff / 3_600_000) % 24,
      m: Math.floor(diff / 60_000) % 60,
      s: Math.floor(diff / 1000) % 60,
    },
    since: 0,
  };
}

