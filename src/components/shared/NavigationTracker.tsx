"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Module state: reset by a full page load, kept across client-side navigation.
let lastPath: string | null = null;
let navigated = false;

/** Whether "back" stays inside the app. `document.referrer` never changes on client-side navigation. */
export function hasNavigatedInApp(): boolean {
  return navigated;
}

export function NavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (lastPath !== null && lastPath !== pathname) navigated = true;
    lastPath = pathname;
  }, [pathname]);
  return null;
}
