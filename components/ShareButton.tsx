"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shares a permanent address: the device's own share sheet where there is one, otherwise the
 * link is copied. If neither is allowed, the address is shown, ready to copy by hand.
 */
export default function ShareButton({ path, title, className = "share" }: { path: string; title: string; className?: string }) {
  const [state, setState] = useState<"ready" | "copied" | "show">("ready");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function share() {
    const url = new URL(path, location.origin).href;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState("ready"), 2400);
    } catch {
      setState("show");
    }
  }

  if (state === "show") {
    return (
      <input className="share-address" readOnly aria-label="Permanent link" value={new URL(path, location.origin).href} autoFocus onFocus={(event) => event.target.select()} />
    );
  }
  return (
    <button type="button" className={`${className} needs-js`} onClick={share}>
      <span aria-live="polite">{state === "copied" ? "Link copied" : "Share"}</span>
    </button>
  );
}
