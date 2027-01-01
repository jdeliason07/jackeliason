/**
 * The cover is water. Poke it and a ring spreads; whatever floats on it (the letters of the
 * greeting, the photos going by) bobs as the ring passes under. Moving a mouse across it leaves
 * a small wake.
 *
 * It costs nothing at rest: rings are drawn on one canvas that only runs while there are rings,
 * and each bob is one short animation the browser plays by itself.
 */

const SPEED = 420; // how fast a ring spreads, pixels a second
const LIFE = 2.1; // seconds until it's gone
const SQUASH = 0.46; // rings are seen at an angle, so they're wider than they are tall
const WAKE_EVERY = 90; // pixels a mouse travels between small rings
const MOST = 9; // rings at once

type Ring = { x: number; y: number; born: number; power: number };

export function startWater(cover: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const pen = canvas.getContext("2d");
  if (!pen) return () => {};
  const sun = getComputedStyle(cover).getPropertyValue("--sun-rgb").trim() || "255, 226, 138";
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let rings: Ring[] = [];
  let frame = 0;
  let scale = 1;
  let shown = true;

  const fit = () => {
    scale = Math.min(1.5, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
  };
  const sized = new ResizeObserver(fit);
  sized.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => (shown = entry.isIntersecting));
  seen.observe(cover);

  function draw(now: number) {
    pen!.setTransform(scale, 0, 0, scale, 0, 0);
    pen!.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    rings = rings.filter((ring) => now - ring.born < LIFE * 1000);
    for (const ring of rings) {
      const t = (now - ring.born) / 1000;
      // Three rings, each a little behind and a little fainter than the last.
      for (let k = 0; k < 3; k++) {
        const age = t - k * 0.13;
        if (age <= 0) continue;
        const radius = SPEED * age * (1 - age / (LIFE * 2.6)) * (0.35 + 0.65 * ring.power);
        const fade = Math.pow(1 - t / LIFE, 2) * (0.62 - k * 0.17) * ring.power;
        pen!.beginPath();
        pen!.ellipse(ring.x, ring.y, radius, radius * SQUASH, 0, 0, Math.PI * 2);
        pen!.lineWidth = 2.4 - k * 0.6;
        pen!.strokeStyle = `rgba(${sun}, ${fade.toFixed(3)})`;
        pen!.stroke();
      }
    }
    frame = rings.length ? requestAnimationFrame(draw) : 0;
  }

  /** A ring at a point on the cover. Power is 1 for a poke, less for a wake. */
  function poke(x: number, y: number, power: number) {
    if (!shown || document.hidden) return;
    rings = [...rings.slice(1 - MOST), { x, y, born: performance.now(), power }];
    if (!frame) frame = requestAnimationFrame(draw);

    const box = cover.getBoundingClientRect();
    const reach = 130 + 620 * Math.max(0, power - 0.3);
    for (const float of cover.querySelectorAll<HTMLElement>(".float")) {
      const at = float.getBoundingClientRect();
      if (!at.width || at.bottom < 0 || at.top > innerHeight) continue;
      const dx = at.left + at.width / 2 - box.left - x;
      const dy = at.top + at.height / 2 - box.top - y;
      const distance = Math.hypot(dx, dy / SQUASH);
      if (distance > reach) continue;
      const lift = power * 20 * Math.pow(1 - distance / reach, 0.7);
      const lean = Math.sign(dx || 1) * lift * (float.dataset.heavy === undefined ? 0.6 : 0.16);
      if (lift < 0.8) continue;
      float.animate(
        [
          { translate: "0 0", rotate: "0deg" },
          { translate: `0 ${-lift}px`, rotate: `${lean}deg`, offset: 0.22 },
          { translate: `0 ${lift * 0.5}px`, rotate: `${-lean * 0.6}deg`, offset: 0.48 },
          { translate: `0 ${-lift * 0.22}px`, rotate: `${lean * 0.25}deg`, offset: 0.74 },
          { translate: "0 0", rotate: "0deg" },
        ],
        { duration: 1500, delay: (distance / SPEED) * 1000, easing: "ease-in-out", composite: "add" },
      );
    }
  }

  const within = (event: PointerEvent) => {
    const box = cover.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top] as const;
  };
  cover.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button === 0 && !(event.target as Element).closest("button, input, label")) poke(...within(event), 1);
    },
    { signal },
  );
  let last: readonly [number, number] | null = null;
  let travelled = 0;
  cover.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      const at = within(event);
      if (last) travelled += Math.hypot(at[0] - last[0], at[1] - last[1]);
      last = at;
      if (travelled < WAKE_EVERY) return;
      travelled = 0;
      poke(...at, 0.3);
    },
    { passive: true, signal },
  );
  cover.addEventListener("pointerleave", () => (last = null), { signal });

  return () => {
    lifetime.abort();
    sized.disconnect();
    seen.disconnect();
    cancelAnimationFrame(frame);
  };
}
