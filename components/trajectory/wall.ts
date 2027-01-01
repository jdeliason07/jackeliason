/**
 * The wall, at /trajectory and behind the homepage's screensaver: photos and lines drifting
 * past, entering low on the left and leaving higher on the right. Every few seconds one comes forward, then settles back.
 *
 * Nothing here runs per frame. Each thing gets one long animation that the browser moves by
 * itself, and twice a second the wall adds what comes next and takes away what has left.
 */

export type WallPhoto = { src: string; srcSet?: string; sizes?: string; width: number; height: number };
export type WallLine = { text: string; italic?: boolean };

/** The feel of it. Shares are of the screen's height unless noted. */
const RISE = 0.32; // how much higher things leave than they entered
const CROSSING = 26; // seconds to cross the screen
const SIZE = 0.4; // a photo's height, at most
const ROWS = 1.2; // distance between rows, as a share of SIZE: over 1 leaves space between them
const GAP = 0.06; // space between neighbours in a row, on average, before making room for other rows
const LINE_EVERY = 3; // every 3rd thing in a row is a line (4th on an upright screen)
const FORWARD_EVERY = 9; // seconds between moments when one comes forward
const RISE_TIME = 1.7; // seconds to come forward, and to go back
const HOLD = 4.5; // seconds it stays

const PACES = [1, 0.9, 1.08, 0.95, 1.04];
const IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";

type Row = { y: number; speed: number; items: Item[]; dealt: number };
type Item = {
  what: WallPhoto | WallLine;
  el: HTMLElement;
  lift: HTMLElement;
  row: Row;
  w: number;
  h: number;
  dy: number;
  from: number;
  line: boolean;
  drift: Animation;
};

const between = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Starts the wall inside `field`. Returns pause/play and a way to stop. */
export function startWall(field: HTMLElement, photos: WallPhoto[], lines: WallLine[]) {
  const veil = document.createElement("div");
  veil.className = "wall-veil";

  let W = 0;
  let H = 0;
  let slope = 0;
  let rowH = 0;
  let lineEvery = LINE_EVERY;
  let rows: Row[] = [];
  let forward: Item | null = null;
  let quietSince = 0;
  let paused = false;

  const xOf = (item: Item) => item.from + (item.row.speed * Number(item.drift.currentTime ?? 0)) / 1000;
  /** Whichever is furthest from its own copies already on the wall, so the same one is rarely seen twice at once. */
  function pick<T extends WallPhoto | WallLine>(from: T[], row: Row, x: number): T {
    const y = row.y - slope * x;
    let best = from[0];
    let furthest = -1;
    for (const each of shuffled(from)) {
      let distance = Infinity;
      for (const item of rows.flatMap((other) => other.items)) {
        if (item.what !== each) continue;
        const at = xOf(item);
        distance = Math.min(distance, Math.hypot((at - x) / W, (yAt(item, at) - y) / H));
      }
      if (distance > furthest) {
        furthest = distance;
        best = each;
      }
    }
    return best;
  }

  const yAt = (item: Item, x: number) => item.row.y - slope * x + item.dy;
  const scaleAt = (x: number) => 0.93 + 0.13 * clamp(x / W, 0, 1);
  const lightAt = (x: number) => 0.45 + 0.55 * clamp(x / W / 0.4, 0, 1);

  function photo(row: Row, x: number) {
    const what = pick(photos, row, x);
    const { src, srcSet, sizes, width, height } = what;
    const ratio = width / height;
    let h = Math.min(Math.sqrt((rowH * rowH * 0.72 * between(0.8, 1)) / ratio), rowH);
    let w = h * ratio;
    if (w > W * 0.62) {
      w = W * 0.62;
      h = w / ratio;
    }
    const img = new Image();
    if (sizes) img.sizes = sizes;
    if (srcSet) img.srcset = srcSet;
    img.src = src;
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    return { what, content: img, w, h, line: false };
  }

  function line(row: Row, x: number) {
    const what = pick(lines, row, x);
    const { text, italic } = what;
    const p = document.createElement("p");
    p.textContent = text;
    if (italic) p.className = "it";
    const n = text.length;
    p.style.fontSize = `${Math.min(H * (n < 12 ? 0.105 : n < 22 ? 0.08 : 0.066), W * (n < 12 ? 0.15 : 0.11))}px`;
    p.style.maxWidth = `${Math.min(H * 0.6, W * 0.7)}px`;
    // Measured off to the side, then shrunk to the words themselves.
    p.style.visibility = "hidden";
    field.append(p);
    const words = document.createRange();
    words.selectNodeContents(p);
    const w = Math.ceil(words.getBoundingClientRect().width) + 2;
    p.style.width = `${w}px`;
    const h = p.offsetHeight;
    p.remove();
    p.style.visibility = "";
    return { what, content: p, w, h, line: true };
  }

  /** Whether something placed here would touch anything in another row on its way across the screen. */
  function touches(row: Row, x: number, dy: number, w: number, h: number) {
    const others = rows.filter((other) => other !== row).flatMap((other) => other.items);
    const space = Math.min(W, H) * 0.03;
    const reach = 1.06 / 2; // things are largest at the right edge
    return others.some((other) => {
      const start = xOf(other);
      for (let t = 0; t <= CROSSING * 1.6; t += CROSSING / 30) {
        const mine = x + row.speed * t;
        const theirs = start + other.row.speed * t;
        if (mine - w / 2 > W || theirs - other.w / 2 > W) return false;
        if (Math.abs(mine - theirs) > (w + other.w) * reach + space) continue;
        if (Math.abs(row.y - slope * mine + dy - yAt(other, theirs)) < (h + other.h) * reach + space) return true;
      }
      return false;
    });
  }

  function add(row: Row, at?: number) {
    const last = row.items.at(-1);
    const near = at ?? xOf(last!) - last!.w - H * GAP;
    const { content, ...made } = lines.length && ++row.dealt % lineEvery === 0 ? line(row, near) : photo(row, near);
    const slack = (Math.max(0, rowH * ROWS - made.h) / 2) * 0.75;
    let from = at ?? xOf(last!) - last!.w / 2 - H * GAP * between(0.6, 1.4) - made.w / 2;
    let dy = between(-slack, slack);
    // Try other heights, then further back, until its whole path is clear.
    for (let tries = 1; tries < 200 && touches(row, from, dy, made.w, made.h); tries++) {
      dy = between(-slack, slack);
      if (tries % 5 === 0) from -= H * 0.04;
    }
    const to = W + made.w;

    const el = document.createElement("div");
    el.className = made.line ? "wall-item is-line" : "wall-item";
    el.style.width = `${made.w}px`;
    el.style.height = `${made.h}px`;
    const lift = document.createElement("div");
    lift.className = "wall-lift";
    lift.append(content);
    el.append(lift);
    field.append(el);

    const place = (x: number) =>
      `translate3d(${(x - made.w / 2).toFixed(2)}px, ${(row.y - slope * x + dy - made.h / 2).toFixed(2)}px, 0) scale(${scaleAt(x).toFixed(4)})`;
    // Size changes only between the two edges and light only over the first 40%, so each gets a stop there.
    const stops = [from, ...[0, W * 0.4, W].filter((x) => x > from && x < to), to];
    const drift = el.animate(
      stops.map((x) => ({ offset: (x - from) / (to - from), transform: place(x), opacity: lightAt(x) })),
      { duration: ((to - from) / row.speed) * 1000, fill: "both" },
    );
    if (paused) drift.pause();
    row.items.push({ el, lift, row, from, dy, drift, ...made });
  }

  function fill(row: Row) {
    while (xOf(row.items.at(-1)!) > -H * 0.4) add(row);
  }

  function build() {
    clear();
    W = field.clientWidth;
    H = field.clientHeight;
    slope = (RISE * H) / W;
    rowH = H * SIZE * (W < H ? 0.66 : 1);
    lineEvery = LINE_EVERY + (W < H ? 1 : 0);
    const deal = Math.floor(Math.random() * lineEvery);
    const step = rowH * ROWS;
    const up = Math.ceil(H / step);
    const down = Math.ceil((RISE * H) / step) + 1;
    // One row passes exactly through the bottom left corner; the others sit above and below it.
    for (let k = -up; k <= down; k++) {
      const row: Row = {
        y: H + k * step,
        speed: (W / CROSSING) * PACES[(k + 50) % PACES.length],
        items: [],
        dealt: (deal + (k + up)) % lineEvery, // staggered, so lines in neighbouring rows don't stack up
      };
      // Some rows at the ends never reach the screen.
      if (row.y + rowH * 0.55 < 0 || row.y - RISE * H - rowH * 0.55 > H) continue;
      rows.push(row);
      add(row, W + between(-0.35, 0.15) * H);
      fill(row);
    }
    field.append(veil);
    quietSince = performance.now();
  }

  function clear() {
    for (const animation of field.getAnimations({ subtree: true })) animation.cancel();
    field.replaceChildren();
    rows = [];
    forward = null;
  }

  function tick() {
    if (paused || document.hidden) return;
    for (const row of rows) {
      fill(row);
      while (row.items.length > 1 && row.items[0] !== forward && xOf(row.items[0]) - row.items[0].w * 0.9 > W) {
        row.items.shift()!.el.remove();
      }
    }
    if (!forward && performance.now() - quietSince > FORWARD_EVERY * 1000) {
      const near = rows
        .flatMap((row) => row.items)
        .filter((item) => {
          const x = xOf(item);
          const y = yAt(item, x);
          const image = item.lift.querySelector("img");
          return x > W * 0.2 && x < W * 0.55 && y > H * 0.18 && y < H * 0.85 && (!image || image.naturalWidth > 0);
        });
      if (near.length) bring(near[Math.floor(Math.random() * near.length)]);
    }
  }

  /** Brings one forward. It keeps drifting underneath, so it goes back to where it would have been. */
  function bring(item: Item) {
    if (forward || paused) return;
    forward = item;
    const length = RISE_TIME * 2 + HOLD;
    const now = xOf(item);
    const big = Math.min((H * 0.68) / item.h, (W * (W < H ? 0.84 : 0.6)) / item.w, item.line ? 1.9 : 2.4);
    const mx = (item.w * big) / 2 + Math.min(W, H) * 0.06;
    const my = (item.h * big) / 2 + H * 0.09;
    // Where it stands still, near where the wall will have carried it.
    const middle = now + (item.row.speed * length) / 2;
    const stand = { x: Math.min(W - mx, Math.max(mx, middle)), y: Math.min(H - my, Math.max(my, yAt(item, middle))) };
    // The wall moves on underneath, so each step makes up the difference.
    const lifted = (t: number): Keyframe => {
      const e = ease(t < RISE_TIME ? t / RISE_TIME : t < RISE_TIME + HOLD ? 1 : clamp((length - t) / RISE_TIME, 0, 1));
      const x = now + item.row.speed * t;
      const scale = scaleAt(x);
      const dx = ((stand.x - x) * e) / scale;
      const dy = ((stand.y - yAt(item, x)) * e) / scale;
      return { offset: t / length, transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${(1 + (big / scale - 1) * e).toFixed(4)})` };
    };
    const steps = Math.round(length * 30);
    const a = RISE_TIME / length;
    const b = (RISE_TIME + HOLD) / length;
    const timing = { duration: length * 1000 };
    const there = <T extends object>(rest: T, out: T, back: T = rest): Keyframe[] => [
      { ...rest, offset: 0, easing: IN_OUT },
      { ...out, offset: a, easing: "linear" },
      { ...out, offset: b, easing: IN_OUT },
      { ...back, offset: 1 },
    ];
    item.el.classList.add("is-forward");
    item.el.animate(there({ opacity: lightAt(now) }, { opacity: 1 }, { opacity: lightAt(now + item.row.speed * length) }), timing);
    veil.animate(there({ opacity: 0 }, { opacity: 0.62 }), timing);
    const lift = item.lift.animate(
      Array.from({ length: steps + 1 }, (_, i) => lifted((length * i) / steps)),
      timing,
    );
    lift.onfinish = () => {
      item.el.classList.remove("is-forward");
      forward = null;
      quietSince = performance.now();
    };
  }

  const lifetime = new AbortController();
  const { signal } = lifetime;
  // Tap a photo or a line to bring it forward.
  field.addEventListener(
    "click",
    (event) => {
      const el = (event.target as Element).closest?.(".wall-item");
      const item = el && rows.flatMap((row) => row.items).find((each) => each.el === el);
      if (item) bring(item);
    },
    { signal },
  );
  // Out of sight, it stops where it is, and goes on from there.
  const move = (on: boolean) => {
    for (const animation of field.getAnimations({ subtree: true })) {
      if (on && animation.playState === "paused") animation.play();
      else if (!on && animation.playState === "running") animation.pause();
    }
  };
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!paused) move(!document.hidden);
      quietSince = performance.now();
    },
    { signal },
  );
  // A phone's address bar coming and going isn't a new screen.
  let resized = 0;
  const sized = new ResizeObserver(() => {
    if (field.clientWidth === W && Math.abs(field.clientHeight - H) < 120) return;
    clearTimeout(resized);
    resized = window.setTimeout(build, 200);
  });

  build();
  sized.observe(field);
  const timer = setInterval(tick, 500);

  return {
    setPaused(value: boolean) {
      paused = value;
      move(!value);
      quietSince = performance.now();
    },
    stop() {
      clearInterval(timer);
      clearTimeout(resized);
      sized.disconnect();
      lifetime.abort();
      clear();
    },
  };
}
