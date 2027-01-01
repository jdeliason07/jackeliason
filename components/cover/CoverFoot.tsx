"use client";

import { useEffect, useRef, useState } from "react";
import { startSlides } from "./slides";

/** The way in, and a way to hold the photos still. Runs the photos too (slides.ts). */
export default function CoverFoot() {
  const slides = useRef<ReturnType<typeof startSlides> | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const cover = document.getElementById("cover");
    if (!cover || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("save-data")) return;
    const show = (slides.current = startSlides(cover));
    return () => show.stop();
  }, []);

  const pause = () => {
    slides.current?.pause(!paused);
    setPaused(!paused);
  };

  const enter = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const inside = document.getElementById("inside");
    inside?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    inside?.focus({ preventScroll: true });
  };

  return (
    <div className="cover-foot">
      <a className="come-in" href="#inside" onClick={enter}>
        Come in <span aria-hidden="true">↓</span>
      </a>
      <button type="button" className="cover-pause needs-js needs-motion" data-paused={paused || undefined} onClick={pause} aria-label={paused ? "Play the photos" : "Pause the photos"}>
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d={paused ? "M5 3l8 5-8 5z" : "M4 3h2.5v10H4zM9.500 3H12v10H9.500z"} />
        </svg>
      </button>
    </div>
  );
}
