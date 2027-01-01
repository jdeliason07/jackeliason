"use client";

import { useEffect, useRef, useState } from "react";
import { signal } from "@/lib/signals";

/** An address meant for an app, not a browser: shown in full, with a button that copies it. */
export default function CopyAddress({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    signal("Follow link opened", { to: label });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2400);
    } catch {
      field.current?.select(); // not allowed to copy, so leave it selected, ready to
    }
  }

  return (
    <div className="copy-address">
      <label>
        <span>{label}</span>
        <input ref={field} readOnly value={url} onFocus={(event) => event.target.select()} />
      </label>
      <button type="button" className="share needs-js" onClick={copy} aria-label={`Copy the address for ${label.toLowerCase()}`}>
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
