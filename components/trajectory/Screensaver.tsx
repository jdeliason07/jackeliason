"use client";

import { useEffect, useRef } from "react";
import { deliberateMove, idleTimer, mayRest, type Scene } from "@/lib/idle";
import { screensaverOn, watchSetting } from "./IdleSwitch";
import type { startWall, WallLine, WallPhoto } from "./wall";

/**
 * The homepage's own screensaver (lib/idle.ts has the rules). It fades the wall in over the page
 * without going anywhere, and the first deliberate touch puts everything back exactly: the
 * scroll, the focus, and nothing underneath pressed. The wall's code and photos load only when
 * it's about to start.
 */
export default function Screensaver({ photos, lines }: { photos: WallPhoto[]; lines: WallLine[] }) {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rest = layer.current;
    const field = rest?.querySelector<HTMLElement>(".wall-field");
    const stage = document.querySelector<HTMLElement>(".on-stage");
    const cover = document.querySelector<HTMLElement>(".cover");
    if (!rest || !field || !stage || !cover) return;
    const root = document.documentElement;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const lifetime = new AbortController();
    const { signal } = lifetime;
    let coverInView = false;
    let wall: ReturnType<typeof startWall> | null = null;
    let state: "awake" | "resting" | "waking" = "awake";
    let before: { focus: HTMLElement | null; x: number; y: number } | null = null;
    let clearing = 0;
    let lastTouch = 0;

    const seen = new IntersectionObserver(([entry]) => (coverInView = entry.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
    seen.observe(cover);

    const scene = (): Scene => {
      const active = document.activeElement as HTMLElement | null;
      return {
        enabled: screensaverOn(),
        reducedMotion: calm.matches,
        saveData: root.classList.contains("save-data"),
        visible: !document.hidden,
        focused: document.hasFocus(),
        coverInView,
        somethingOpen: root.matches(".menu-shown, .panel-open") || Boolean(document.querySelector("dialog[open]")),
        typing: Boolean(active?.matches("input, textarea, select, [contenteditable]")),
        selecting: !(getSelection()?.isCollapsed ?? true),
        playing: [...document.querySelectorAll("video, audio")].some((media) => !(media as HTMLMediaElement).paused),
      };
    };

    const timer = idleTimer({
      scene,
      clock: { set: (run, ms) => window.setTimeout(run, ms), clear: (id) => clearTimeout(id) },
      rest: async () => {
        const asked = performance.now();
        const { startWall } = await import("./wall");
        if (signal.aborted) return;
        // Someone may have come back while that was loading.
        if (lastTouch > asked || !mayRest(scene())) {
          timer.wake();
          return timer.touch();
        }
        before = { focus: document.activeElement as HTMLElement | null, x: scrollX, y: scrollY };
        moved = deliberateMove();
        state = "resting";
        rest.hidden = false;
        wall = startWall(field, photos, lines);
        void rest.offsetWidth; // so the fade has somewhere to start from
        root.classList.add("is-resting");
        stage.inert = true;
      },
    });

    let moved = deliberateMove();
    const wake = () => {
      if (state !== "resting") return;
      state = "waking";
      stage.inert = false;
      root.classList.remove("is-resting");
      if (before) {
        scrollTo({ left: before.x, top: before.y, behavior: "instant" });
        if (before.focus && before.focus !== document.body) before.focus.focus({ preventScroll: true });
      }
      // The layer stays over the page until the press that woke it is well over.
      clearing = window.setTimeout(() => {
        wall?.stop();
        wall = null;
        rest.hidden = true;
        state = "awake";
        timer.wake();
      }, 650);
    };

    const swallow = (event: Event) => {
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
    };
    const listen = (type: string, wakes: (event: Event) => boolean) =>
      addEventListener(
        type,
        (event) => {
          if (state === "awake") {
            lastTouch = performance.now();
            return timer.touch();
          }
          if (wakes(event)) wake();
          swallow(event);
        },
        { capture: true, passive: false, signal },
      );
    for (const type of ["pointerdown", "keydown", "wheel", "touchmove"]) listen(type, () => true);
    for (const type of ["pointerup", "click", "auxclick", "contextmenu", "keyup", "touchstart", "touchend"]) listen(type, () => false);
    listen("pointermove", (event) => moved((event as PointerEvent).clientX, (event as PointerEvent).clientY));
    addEventListener("scroll", () => (state === "awake" ? timer.touch() : undefined), { capture: true, passive: true, signal });
    addEventListener("focus", () => timer.touch(), { signal });
    addEventListener("popstate", wake, { capture: true, signal });
    addEventListener("pagehide", wake, { signal });
    document.addEventListener("visibilitychange", () => (document.hidden ? wake() : timer.touch()), { signal });
    calm.addEventListener("change", wake, { signal });
    const unwatch = watchSetting(() => timer.touch());
    timer.touch();

    return () => {
      lifetime.abort();
      unwatch();
      seen.disconnect();
      timer.stop();
      clearTimeout(clearing);
      wall?.stop();
      stage.inert = false;
      root.classList.remove("is-resting");
    };
  }, [photos, lines]);

  return (
    <div className="rest" ref={layer} hidden aria-hidden="true">
      <div className="wall-field is-moving" />
    </div>
  );
}
