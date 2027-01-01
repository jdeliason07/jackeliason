"use client";

import { useEffect, useRef, useState } from "react";
import { readMarks, saveMark } from "@/lib/progress";
import { signal } from "@/lib/signals";

/** The line on screen, from the top, that counts as where someone is reading. */
const EYE = 0.3;

/**
 * Keeps a reader's place in a chapter, in their own browser: which paragraph is at eye level and
 * how far into it, so it holds on a different size of screen. Offers the way back on return, and
 * goes straight there when the address ends in #resume.
 */
export default function Bookmark({ refName, title }: { refName: string; title: string }) {
  const [offer, setOffer] = useState(false);
  const go = useRef<() => void>(() => {});

  useEffect(() => {
    const text = document.querySelector<HTMLElement>(".leaf .entry");
    if (!text) return;
    const blocks = [...text.children] as HTMLElement[];
    const before = readMarks(localStorage)[refName];

    go.current = () => {
      const block = blocks[before?.block ?? 0];
      if (!block) return;
      const box = block.getBoundingClientRect();
      scrollTo({ top: box.top + scrollY + box.height * (before?.into ?? 0) - innerHeight * EYE, behavior: "instant" });
      setOffer(false);
    };

    let touched = false;
    let finished = false;
    const save = () => {
      if (!touched) return;
      const eye = innerHeight * EYE;
      const box = text.getBoundingClientRect();
      const share = Math.min(1, Math.max(0, (innerHeight - box.top) / box.height));
      let at = blocks.findIndex((block) => block.getBoundingClientRect().bottom > eye);
      if (at < 0) at = blocks.length - 1;
      const here = blocks[at].getBoundingClientRect();
      const into = Math.min(1, Math.max(0, (eye - here.top) / Math.max(1, here.height)));
      const begun = box.top < eye;
      const done = share >= 0.995;
      saveMark(localStorage, refName, { title, at: Date.now(), block: at, into: Number(into.toFixed(3)), share: begun ? Number(share.toFixed(3)) : 0, done });
      if (done && !finished) {
        finished = true;
        signal("Chapter read", { work: refName });
      }
    };

    let waiting = 0;
    const lifetime = new AbortController();
    const { signal: until } = lifetime;
    addEventListener(
      "scroll",
      () => {
        touched = true;
        if (!waiting) waiting = window.setTimeout(() => ((waiting = 0), save()), 400);
      },
      { passive: true, signal: until },
    );
    addEventListener("pagehide", save, { signal: until });
    document.addEventListener("visibilitychange", () => document.hidden && save(), { signal: until });

    const midway = before && !before.done && (before.share ?? 0) > 0.05;
    const frame = requestAnimationFrame(() => {
      if (midway && location.hash === "#resume") go.current();
      else if (midway) setOffer(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(waiting);
      lifetime.abort();
    };
  }, [refName, title]);

  if (!offer) return null;
  return (
    <button type="button" className="bookmark" onClick={() => go.current()}>
      Pick up where you left off
    </button>
  );
}
