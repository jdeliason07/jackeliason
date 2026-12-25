"use client";

import { useEffect, useRef, useState } from "react";
import { startWall, type WallLine, type WallPhoto } from "./wall";

/**
 * Runs the wall (wall.ts) over the still version the server sent, which stays in place for screen
 * readers, for reduced motion, and without JavaScript.
 */
export default function Trajectory({ photos, lines }: { photos: WallPhoto[]; lines: WallLine[] }) {
  const sea = useRef<HTMLDivElement>(null);
  const wall = useRef<ReturnType<typeof startWall> | null>(null);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let stopped = false;
    const run = () => {
      wall.current?.stop();
      wall.current = null;
      if (!stopped && !calm.matches && sea.current) wall.current = startWall(sea.current, photos, lines);
      setPaused(false);
      setMoving(Boolean(wall.current));
    };
    // The lines are measured, so they wait for their typeface, but not for long.
    Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]).then(run);
    calm.addEventListener("change", run);
    return () => {
      stopped = true;
      calm.removeEventListener("change", run);
      wall.current?.stop();
      wall.current = null;
    };
  }, [photos, lines]);

  return (
    <>
      <div className={moving ? "wall-sea is-moving" : "wall-sea"} ref={sea} aria-hidden="true" />
      {moving && (
        <button
          className="wall-pause"
          type="button"
          onClick={() => {
            wall.current?.setPaused(!paused);
            setPaused(!paused);
          }}
        >
          {paused ? "Play" : "Pause"}
        </button>
      )}
    </>
  );
}
