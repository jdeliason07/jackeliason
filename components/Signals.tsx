"use client";

import { Analytics } from "@vercel/analytics/next";
import { useEffect } from "react";
import { signal, type Signal } from "@/lib/signals";

/**
 * Page views, and clicks on links marked data-signal (with data-signal-to for where they lead).
 * The studio is left out entirely.
 */
export default function Signals() {
  useEffect(() => {
    const listen = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.<HTMLElement>("[data-signal]");
      if (link) signal(link.dataset.signal as Signal, link.dataset.signalTo ? { to: link.dataset.signalTo } : {});
    };
    document.addEventListener("click", listen, { capture: true });
    return () => document.removeEventListener("click", listen, { capture: true });
  }, []);
  return <Analytics beforeSend={(event) => (new URL(event.url).pathname.startsWith("/write") ? null : event)} />;
}
