"use client";

import { useEffect } from "react";
import { startHopping } from "./hop";

/** Lets the cover's letters and photos hop when touched (hop.ts). Not with reduced motion. */
export default function Hop() {
  useEffect(() => {
    const cover = document.getElementById("cover");
    if (!cover || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startHopping(cover);
  }, []);
  return null;
}
