"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ShareButton from "../ShareButton";
import IdleSwitch from "./IdleSwitch";
import { startWall, type WallLine, type WallPhoto } from "./wall";

const SEEN = "jackeliason:trajectory-intro";

/**
 * Runs the wall (wall.ts) over the still version the server sent, which stays in place for screen
 * readers, for reduced motion, for anyone saving data, and without JavaScript.
 */
export default function Trajectory({ photos, lines, intro }: { photos: WallPhoto[]; lines: WallLine[]; intro: string[] }) {
  const field = useRef<HTMLDivElement>(null);
  const wall = useRef<ReturnType<typeof startWall> | null>(null);
  const note = useRef<HTMLDialogElement>(null);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [immersed, setImmersed] = useState(false);

  const run = useCallback(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("save-data");
    wall.current?.stop();
    wall.current = !still && field.current ? startWall(field.current, photos, lines) : null;
    setPaused(false);
    setMoving(Boolean(wall.current));
    setSaving(document.documentElement.classList.contains("save-data"));
  }, [photos, lines]);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let stopped = false;
    // The lines are measured, so they wait for their typeface, but not for long.
    Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]).then(() => {
      if (!stopped) run();
    });
    calm.addEventListener("change", run);
    return () => {
      stopped = true;
      calm.removeEventListener("change", run);
      wall.current?.stop();
      wall.current = null;
    };
  }, [run]);

  // The note introduces itself once on a device, and stays a button away after that.
  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN)) return;
    } catch {
      return;
    }
    const arrive = setTimeout(() => {
      // A dialog takes the focus when it opens. This one wasn't asked for, so it gives it back.
      const focus = document.activeElement as HTMLElement | null;
      note.current?.show();
      (document.activeElement as HTMLElement | null)?.blur();
      if (focus && focus !== document.body) focus.focus({ preventScroll: true });
    }, 900);
    return () => clearTimeout(arrive);
  }, []);
  const closeNote = () => {
    note.current?.close();
    try {
      localStorage.setItem(SEEN, "1");
    } catch {}
  };

  // Full screen when the browser can, and the same view inside the page when it can't.
  useEffect(() => {
    if (!immersed) return;
    const root = document.documentElement;
    root.classList.add("is-immersed", "is-stirring");
    let quiet = 0;
    const stir = () => {
      root.classList.add("is-stirring");
      clearTimeout(quiet);
      quiet = window.setTimeout(() => root.classList.remove("is-stirring"), 2600);
    };
    const left = () => !document.fullscreenElement && setImmersed(false);
    const key = (event: KeyboardEvent) => (event.key === "Escape" ? setImmersed(false) : stir());
    stir();
    addEventListener("pointermove", stir);
    addEventListener("pointerdown", stir);
    addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", left);
    return () => {
      clearTimeout(quiet);
      removeEventListener("pointermove", stir);
      removeEventListener("pointerdown", stir);
      removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", left);
      root.classList.remove("is-immersed", "is-stirring");
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [immersed]);

  function enter() {
    closeNote();
    setImmersed(true);
    void document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
  }

  return (
    <>
      <div className={moving ? "wall-field is-moving" : "wall-field"} ref={field} aria-hidden="true" />
      <div className="wall-controls needs-js">
        {moving && (
          <>
            <button type="button" className="small-control is-lead" onClick={enter}>
              Enter fullscreen
            </button>
            <button
              type="button"
              className="small-control"
              onClick={() => {
                wall.current?.setPaused(!paused);
                setPaused(!paused);
              }}
            >
              {paused ? "Play" : "Pause"}
            </button>
          </>
        )}
        {saving && (
          <button
            type="button"
            className="small-control is-lead"
            onClick={() => {
              document.documentElement.classList.remove("save-data");
              run();
            }}
          >
            Play
          </button>
        )}
        <button type="button" className="small-control" onClick={() => (note.current?.open ? closeNote() : note.current?.show())}>
          About Trajectory
        </button>
        <ShareButton path="/trajectory" title="Trajectory" className="small-control" />
      </div>
      <dialog className="wall-note" ref={note} aria-label="About Trajectory" onKeyDown={(event) => event.key === "Escape" && closeNote()}>
        {intro.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <IdleSwitch explain />
        <button type="button" className="note-close" onClick={closeNote}>
          Close
        </button>
      </dialog>
      {immersed && (
        <button type="button" className="small-control wall-exit" onClick={() => setImmersed(false)}>
          Exit
        </button>
      )}
    </>
  );
}
