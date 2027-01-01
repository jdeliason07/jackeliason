/**
 * Touch the cover and whatever is near jumps: the letters of the greeting, the photos going by.
 * The closest go first and highest. Running a mouse across it makes them skip a little.
 *
 * It costs nothing at rest: each hop is one short animation the browser plays by itself.
 */

const SPREAD = 1500; // how fast the hop passes from one to the next, pixels a second
const SKIP_EVERY = 90; // pixels a mouse travels between small hops

export function startHopping(cover: HTMLElement): () => void {
  const lifetime = new AbortController();
  const { signal } = lifetime;

  /** Hops everything around a point on the screen. Power is 1 for a touch, less for a passing mouse. */
  function hop(x: number, y: number, power: number) {
    const reach = 130 + 480 * Math.max(0, power - 0.3);
    for (const float of cover.querySelectorAll<HTMLElement>(".float")) {
      const at = float.getBoundingClientRect();
      if (!at.width || at.bottom < 0 || at.top > innerHeight) continue;
      const dx = at.left + at.width / 2 - x;
      const distance = Math.hypot(dx, at.top + at.height / 2 - y);
      if (distance > reach) continue;
      const height = power * 24 * Math.pow(1 - distance / reach, 0.7);
      if (height < 0.8) continue;
      const lean = Math.sign(dx || 1) * height * (float.dataset.heavy === undefined ? 0.5 : 0.14);
      float.animate(
        [
          { translate: "0 0", rotate: "0deg", easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
          { translate: `0 ${-height}px`, rotate: `${lean}deg`, offset: 0.38, easing: "cubic-bezier(0.6, 0, 0.8, 0.3)" },
          { translate: "0 0", rotate: "0deg", offset: 0.7, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
          { translate: `0 ${-height * 0.16}px`, offset: 0.84, easing: "cubic-bezier(0.6, 0, 0.8, 0.3)" },
          { translate: "0 0", rotate: "0deg" },
        ],
        { duration: 620, delay: (distance / SPREAD) * 1000, composite: "add" },
      );
    }
  }

  cover.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button === 0 && !(event.target as Element).closest("button, input, label")) hop(event.clientX, event.clientY, 1);
    },
    { signal },
  );
  let last: readonly [number, number] | null = null;
  let travelled = 0;
  cover.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      const at = [event.clientX, event.clientY] as const;
      if (last) travelled += Math.hypot(at[0] - last[0], at[1] - last[1]);
      last = at;
      if (travelled < SKIP_EVERY) return;
      travelled = 0;
      hop(...at, 0.3);
    },
    { passive: true, signal },
  );
  cover.addEventListener("pointerleave", () => (last = null), { signal });

  return () => lifetime.abort();
}
