"use client";

import { useEffect, useRef } from "react";

/**
 * A blue line across the top of the screen that fills as an essay is read. It runs from the
 * start of the essay (`.essay-col`) to its end, and stays hidden when the essay fits the screen.
 */
export default function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const line = bar.current;
    const essay = document.querySelector(".essay-col");
    if (!line || !essay || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let start = 0;
    let distance = 0;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const value = distance > 0 ? Math.min(1, Math.max(0, (window.scrollY - start) / distance)) : 0;
      line.style.transform = `scaleX(${value})`;
    };
    const measure = () => {
      const box = essay.getBoundingClientRect();
      start = Math.max(0, box.top + window.scrollY - window.innerHeight * 0.25);
      distance = box.bottom + window.scrollY - window.innerHeight - start;
      line.hidden = distance <= 0;
      draw();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(measure);
    resize.observe(essay);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={bar} className="progress" aria-hidden="true" />;
}
