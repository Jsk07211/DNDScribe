"use client";

import { useSyncExternalStore } from "react";

let cached: number | null = null;
const subscribe = () => () => {};
const getSnapshot = () => (cached ??= Date.now());
const getServerSnapshot = () => null;

// Current time, read only in the browser so server and client HTML match.
export function useToday(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function daysBetween(fromIso: string, to: number): number {
  return Math.max(0, Math.floor((to - new Date(fromIso).getTime()) / 86400000));
}
