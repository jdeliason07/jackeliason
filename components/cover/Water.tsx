"use client";

import { useEffect, useRef } from "react";
import { startWater } from "./water";

/** The surface of the cover (water.ts). Decoration only, and still with reduced motion. */
export default function Water() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cover = canvas.current?.closest<HTMLElement>(".cover");
    if (!cover || !canvas.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startWater(cover, canvas.current);
  }, []);
  return <canvas ref={canvas} className="cover-water" aria-hidden="true" />;
}
