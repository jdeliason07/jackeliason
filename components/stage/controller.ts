/**
 * The homepage stage (components/stage/Stage.tsx). Scroll position draws the change from the
 * cover to the index, and a row opens in place into its panel. Both run on the browser's own
 * scrolling, history, and Web Animations; nothing here re-renders React.
 *
 * startStage() wires everything up and returns a function that takes it all down again.
 */
export function startStage(): () => void {
  const root = document.documentElement;
  const $ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) =>
    scope.querySelector(selector) as T;
  const $$ = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) =>
    [...scope.querySelectorAll(selector)] as T[];

  const shell = $(".on-stage");
  if (!shell) return () => {};
  // The head script drops "js" if this hasn't started after a while (a failed or very slow
  // download), leaving a plain page. Starting late but before anyone has scrolled, take the
  // animated stage back: at the top of the page the two look the same.
  if (!root.classList.contains("js") && scrollY < 8) root.classList.add("js");
  const stage = $(".stage");
  const bar = $(".stage-bar");
  const turn = $<HTMLAnchorElement>(".turn");
  const directory = $(".directory");
  const heading = $(".directory-heading");
  const items = $$(".item");
  const panels = new Map($$(".panel").map((panel) => [panel.id, panel]));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const siteName = shell.dataset.site ?? "";

  // Everything this adds to the page, so cleanup can take it away.
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const on = (target: EventTarget, type: string, listener: EventListener, options: AddEventListenerOptions = {}) =>
    target.addEventListener(type, listener, { ...options, signal });
  const timers = new Set<number>();
  const later = (callback: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      callback();
    }, ms);
    timers.add(id);
    return id;
  };

  const cast = {
    lines: $$(".cover .line"),
    spine: $(".spine"),
    foot: $(".cover-foot"),
    cue: $(".cue"),
    ground: $(".ground-rule"),
    heading: $(".line", heading),
    rows: items.map((item) => ({
      rule: $(".item-rule", item),
      no: $(".item-no", item),
      rise: $(".item-rise", item),
      ends: [$(".item-label", item), $<SVGElement>(".expand", item)] as (HTMLElement | SVGElement)[],
    })),
  };

  /* ---------- Cover to index ---------- */

  const part = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));
  const out = (t: number) => 1 - (1 - t) ** 3;
  const both = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const away = (t: number) => t ** 1.7;

  let flow = false;
  let shown = -1;
  let target = 0;
  let frame = 0;
  let last = 0;
  let short = 0.05;
  let direction = 1;

  function draw(p: number) {
    shown = p;
    const still = calm.matches;
    cast.lines.forEach((line, i) => {
      if (still) line.style.opacity = String(1 - part(p, 0.2, 0.5));
      else
        line.style.transform = `translate3d(0,${-4 * both(part(p, 0, 0.15)) - 132 * away(part(p, 0.13 + i * 0.055, 0.4 + i * 0.065))}%,0)`;
    });
    const leaving = String(1 - part(p, 0.1, 0.36));
    cast.spine.style.opacity = leaving;
    cast.foot.style.opacity = leaving;
    cast.cue.style.opacity = String(1 - part(p, 0.03, 0.16));
    // The short line under "Scroll" is the index's last rule, not yet drawn.
    const reach = both(part(p, 0.04, 0.6));
    cast.ground.style.transform = `scaleX(${short + (1 - short) * reach})`;
    cast.ground.style.opacity = String(1 - 0.7 * part(p, 0.55, 0.95));

    const entering = part(p, 0.3, 0.52);
    if (still) cast.heading.style.opacity = String(part(p, 0.35, 0.55));
    else cast.heading.style.transform = `translate3d(0,${112 * (1 - out(entering))}%,0)`;
    cast.rows.forEach((row, i) => {
      row.rule.style.transform = `scaleX(${still ? 1 : both(part(p, 0.2 + i * 0.045, 0.56 + i * 0.05))})`;
      row.rule.style.opacity = String(still ? part(p, 0.4, 0.7) : 1);
      row.no.style.opacity = p === 1 ? "" : String(part(p, 0.32 + i * 0.055, 0.48 + i * 0.06));
      const t = part(p, 0.34 + i * 0.07, 0.66 + i * 0.083);
      if (still) row.rise.style.opacity = p === 1 ? "" : String(part(p, 0.45 + i * 0.03, 0.65 + i * 0.03));
      else row.rise.style.transform = t >= 1 ? "none" : `translate3d(0,${122 * (1 - out(t))}%,0)`;
      for (const end of row.ends) end.style.opacity = p === 1 ? "" : String(part(p, 0.66 + i * 0.045, 0.82 + i * 0.045));
    });

    directory.classList.toggle("is-live", p > 0.2);
    directory.classList.toggle("is-ready", p > 0.9);
    directory.inert = p < 0.6;
    face(p > 0.5);
  }

  function face(index: boolean) {
    if (root.classList.contains("at-index") === index) return;
    root.classList.toggle("at-index", index);
    turn.setAttribute("href", index ? "/" : "/projects");
    const [there, back] = $$(".turn-roll span", turn);
    there.setAttribute("aria-hidden", String(index));
    back.setAttribute("aria-hidden", String(!index));
    // A reload or a return from another page comes back to the same state.
    history.replaceState({ ...history.state, index }, "");
  }

  const end = () => Math.max(1, root.scrollHeight - innerHeight);
  const progress = () => Math.min(1, Math.max(0, scrollY / end()));

  function tick(now: number) {
    const step = Math.min(64, now - last);
    last = now;
    const next = shown + (target - shown) * (1 - Math.exp(-step / 55));
    const arrived = Math.abs(target - next) < 0.0006;
    draw(arrived ? target : next);
    frame = arrived ? 0 : requestAnimationFrame(tick);
  }

  function follow() {
    if (flow) return face(scrollY > innerHeight * 0.4);
    if (current) return;
    const next = progress();
    if (next !== target) direction = Math.sign(next - target);
    target = next;
    if (!frame && target !== shown) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  // Scrolling that stops part-way is carried to the nearer side in its own direction. Any new input takes over.
  let glide = 0;
  const halt = () => {
    cancelAnimationFrame(glide);
    glide = 0;
  };
  function travel(to: number, done?: () => void) {
    halt();
    const from = scrollY;
    const distance = to - from;
    if (calm.matches || Math.abs(distance) < 2) {
      scrollTo(0, to);
      done?.();
      return;
    }
    const time = 420 + 620 * Math.min(1, Math.abs(distance) / end());
    const start = performance.now();
    const move = (now: number) => {
      const t = Math.min(1, (now - start) / time);
      scrollTo(0, from + distance * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
      if (t < 1) glide = requestAnimationFrame(move);
      else {
        glide = 0;
        done?.();
      }
    };
    glide = requestAnimationFrame(move);
  }
  let touching = false;
  function rest() {
    if (flow || current || touching || glide) return;
    const p = progress();
    if (p <= 0.1 && direction > 0) return;
    if (p >= 0.9 && direction < 0) return;
    if (p > 0.004 && p < 0.996) travel(direction > 0 ? end() : 0);
  }
  let idle = 0;
  on(
    window,
    "scroll",
    () => {
      follow();
      clearTimeout(idle);
      if (!glide) idle = later(rest, 220);
    },
    { passive: true },
  );
  for (const type of ["wheel", "pointerdown", "keydown"]) on(window, type, halt, { passive: true });
  on(
    window,
    "touchstart",
    () => {
      touching = true;
      halt();
    },
    { passive: true },
  );
  for (const type of ["touchend", "touchcancel"]) {
    on(
      window,
      type,
      () => {
        touching = false;
        clearTimeout(idle);
        idle = later(rest, 180);
      },
      { passive: true },
    );
  }

  function place(index: boolean) {
    halt();
    cancelAnimationFrame(frame);
    frame = 0;
    if (flow) {
      scrollTo(0, index ? directory.offsetTop : 0);
      return face(index);
    }
    scrollTo(0, index ? end() : 0);
    target = index ? 1 : 0;
    draw(target);
  }

  // A screen too short for the whole index, or very large text, gets the same page scrolling normally.
  function fit() {
    const was = flow;
    const index = root.classList.contains("at-index");
    root.classList.remove("is-flow");
    const top =
      Math.min(...[cast.spine, $(".statement-lines")].map((element) => element.getBoundingClientRect().top)) -
      stage.getBoundingClientRect().top;
    const rowsFit = items.every((item) => {
      const mask = $(".item-mask", item);
      return mask.offsetTop + mask.offsetHeight <= item.offsetHeight + 8;
    });
    flow = top < bar.offsetHeight - 12 || directory.scrollHeight > directory.clientHeight + 2 || !rowsFit;
    root.classList.toggle("is-flow", flow);
    short = Math.min(0.5, 72 / Math.max(1, cast.ground.offsetWidth));
    if (flow) {
      directory.inert = false;
      directory.classList.add("is-live", "is-ready");
      for (const element of stage.querySelectorAll("[style]")) element.removeAttribute("style");
    }
    if (current || shown < 0) return;
    if (was !== flow || target > 0.999) place(index);
    else follow();
  }

  for (const link of $$<HTMLAnchorElement>("[data-to-index]")) {
    on(link, "click", (event) => {
      const click = event as MouseEvent;
      if (click.metaKey || click.ctrlKey || click.shiftKey) return;
      click.preventDefault();
      const index = link !== turn || !root.classList.contains("at-index");
      const keyboard = click.detail === 0;
      travel(index ? (flow ? directory.offsetTop : end()) : 0, () => {
        if (!index || !keyboard) return;
        if (!flow) {
          target = 1;
          draw(1);
        }
        $<HTMLAnchorElement>("a", items[0]).focus({ preventScroll: true });
      });
    });
  }
  on($(".brand", bar), "click", (event) => {
    const click = event as MouseEvent;
    if (click.metaKey || click.ctrlKey || click.shiftKey) return;
    click.preventDefault();
    travel(0);
  });

  // The pull follows where the pointer is on the row, from 8 to 16 pixels, and the line starts from there.
  for (const item of items) {
    const link = $("a", item);
    on(link, "pointerenter", (event) => {
      const box = link.getBoundingClientRect();
      link.style.setProperty("--from", `${(((event as PointerEvent).clientX - box.left) / box.width) * 100}%`);
    });
    on(link, "pointermove", (event) => {
      const pointer = event as PointerEvent;
      if (pointer.pointerType !== "mouse") return;
      const box = link.getBoundingClientRect();
      link.style.setProperty("--pull", `${(8 + 8 * ((pointer.clientX - box.left) / box.width)).toFixed(1)}px`);
    });
  }

  /* ---------- Index to panel ---------- */

  type Spec = { element: Element; frames: Keyframe[]; delay: number; duration: number; easing: string };
  type State = {
    slug: string;
    panel: HTMLElement;
    item: HTMLElement;
    animations: Animation[];
    phase: "opening" | "open" | "closing";
    keyboard: boolean;
    token?: object | null;
  };

  let current: State | null = null;
  const opening = 700;
  const unfold = "cubic-bezier(.66,0,.12,1)";
  const settle = "cubic-bezier(.22,1,.36,1)";
  const accent = getComputedStyle(root).getPropertyValue("--sage-rgb").trim() || "74,94,76";

  const entrances: Record<string, [Keyframe[], number, string]> = {
    lift: [[{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 380, settle],
    rise: [
      [
        { transform: "translateY(100%)", clipPath: "inset(0 -5% 100% -5%)" },
        { transform: "none", clipPath: "inset(-10% -5% -10% -5%)" },
      ],
      560,
      settle,
    ],
    dash: [[{ opacity: 0, transform: "translateX(-72px) skewX(-9deg)" }, { opacity: 1, transform: "none" }], 420, settle],
    trace: [[{ clipPath: "inset(-5% 100% -5% 0)" }, { clipPath: "inset(-5% 0 -5% 0)" }], 620, "cubic-bezier(.5,0,.1,1)"],
    stroke: [[{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 560, "cubic-bezier(.5,0,.1,1)"],
  };

  // Each wordmark arrives in its own way. The drawings themselves are never altered, only moved into place.
  type Move = [Element, Keyframe[], number, number, string];
  const signatures: Record<string, (mark: Element) => Move[]> = {
    korvo: (mark) =>
      $$(".letter", mark).map((letter, i): Move => [letter, [{ transform: "translateY(760px)" }, { transform: "none" }], 190 + i * 34, 560, settle]),
    "race-against-cancers": (mark) => [
      [
        mark,
        [
          { clipPath: "inset(-5% 100% -5% 0)", transform: "translateX(-5%)" },
          { clipPath: "inset(-5% 0 -5% 0)", transform: "none" },
        ],
        330,
        460,
        "cubic-bezier(.3,0,.1,1)",
      ],
    ],
    vates: (mark) =>
      $$(".letter", mark).map((letter, i): Move => [
        letter,
        [{ opacity: 0, transform: `translateX(${(i - 2) * 110}px)` }, { opacity: 1, transform: "none" }],
        170 + Math.abs(i - 2) * 30,
        640,
        settle,
      ]),
  };

  function compose(panel: HTMLElement, item: HTMLElement): Spec[] {
    const specs: Spec[] = [];
    const add = (element: Element | null, frames: Keyframe[], delay: number, duration: number, easing = unfold) => {
      if (element) specs.push({ element, frames, delay, duration, easing });
    };

    if (calm.matches) {
      add(panel, [{ opacity: 0 }, { opacity: 1 }], 0, 160, "linear");
      return specs;
    }

    const link = $("a", item);
    const from = link.getBoundingClientRect();
    const to = panel.getBoundingClientRect();
    const up = from.top - to.top;
    const down = to.bottom - from.bottom;
    const ground = getComputedStyle(panel).getPropertyValue("--bg").trim();
    const ink = getComputedStyle(panel).color;

    // The row's own edges travel out to the panel's edges, and push the neighbouring rows ahead of them.
    add(
      panel,
      [{ clipPath: `inset(${up}px ${to.right - from.right}px ${down}px ${from.left - to.left}px)` }, { clipPath: "inset(0px 0px 0px 0px)" }],
      0,
      opening,
    );
    add(
      panel,
      [
        { backgroundColor: `rgba(${accent},0)` },
        { backgroundColor: `rgba(${accent},1)`, offset: 0.14 },
        { backgroundColor: ground, offset: 0.62 },
        { backgroundColor: ground },
      ],
      0,
      opening,
      "linear",
    );
    const position = items.indexOf(item);
    const push = (element: Element, distance: number) =>
      add(element, [{ transform: "none" }, { transform: `translateY(${distance}px)` }], 0, opening);
    items.forEach((other, i) => {
      if (i !== position) push(other, i < position ? -up : down);
    });
    push(heading, -up);
    add(cast.ground, [{ translate: "0 0" }, { translate: `0 ${down}px` }], 0, opening);
    add(bar, [{ opacity: 1 }, { opacity: 0 }], 0, 260, "linear");

    // The title and its number are the same objects before and after.
    const title = $(".panel-title", panel);
    const carry = (source: HTMLElement, goal: HTMLElement, colour: string) => {
      const a = source.getBoundingClientRect();
      const b = goal.getBoundingClientRect();
      const scale = parseFloat(getComputedStyle(source).fontSize) / parseFloat(getComputedStyle(goal).fontSize);
      goal.style.transformOrigin = "0 0";
      add(goal, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${scale})` }, { transform: "none" }], 0, opening);
      // The change of ink is quick, at the moment the ground has lightened enough to need it.
      add(
        goal,
        [{ color: "#fff" }, { color: "#fff", offset: 0.29 }, { color: colour, offset: 0.37 }, { color: colour }],
        0,
        opening,
        "linear",
      );
    };
    carry($(".item-title", item), title, ink);
    const panelNo = $(".panel-no", panel);
    carry($(".item-no", item), panelNo, getComputedStyle(panelNo).color);
    for (const piece of [$(".item-label", item), $(".expand", item)]) add(piece, [{ opacity: 1 }, { opacity: 0 }], 0, 120, "linear");
    add($(".panel-close", panel), [{ opacity: 0 }, { opacity: 1 }], 320, 280, "linear");
    for (const pin of $$(".pin", panel)) add(pin, [{ transform: "scale(0)" }, { transform: "none" }], 420, 300, settle);

    const mark = $(".wordmark", panel);
    if (mark) {
      const moves = signatures[panel.id]?.(mark) ?? [[mark, entrances.rise[0], 200, 560, settle] as Move];
      for (const [element, frames, delay, duration, easing] of moves) add(element, frames, delay, duration, easing);
    }
    for (const element of $$("[data-in]", panel)) {
      const [frames, duration, easing] = entrances[element.dataset.in ?? ""] ?? entrances.lift;
      add(element, frames, Number(element.dataset.at || 0) * 0.8, duration, easing);
    }
    return specs;
  }

  // Every part shares one length, so the whole group can turn around at any moment and stay together.
  function score(specs: Spec[]): Animation[] {
    const length = Math.max(...specs.map((spec) => spec.delay + spec.duration));
    return specs.map(({ element, frames, delay, duration, easing }) =>
      element.animate(frames, { delay, duration, easing, endDelay: length - delay - duration, fill: "both" }),
    );
  }

  const direct = new Set(["essays", "about"]);
  const addressOf = (slug: string) => (direct.has(slug) ? `/${slug}` : `/#${slug}`);
  function slugHere(): string | null {
    const path = location.pathname.slice(1);
    if (direct.has(path)) return path;
    const hash = decodeURIComponent(location.hash.slice(1));
    return path === "" && panels.has(hash) ? hash : null;
  }

  function name(slug: string | null) {
    if (slug) document.title = `${$(".panel-title", panels.get(slug)!).textContent} · ${siteName}`;
    else document.title = location.pathname === "/projects" ? `Index · ${siteName}` : siteName;
  }

  function guard(on: boolean) {
    stage.inert = on;
    bar.inert = on;
    $(".skip").inert = on;
    root.classList.toggle("panel-open", on);
  }

  const focusOn = (element: HTMLElement, keyboard = false) =>
    element.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions);

  function settleOpen(state: State) {
    for (const animation of state.animations) animation.cancel();
    state.animations = [];
    state.phase = "open";
    state.panel.classList.remove("is-moving");
    root.classList.add("is-covered");
  }

  function settleClosed(state: State) {
    for (const animation of state.animations) animation.cancel();
    state.animations = [];
    state.panel.classList.remove("is-open", "is-moving");
    state.item.classList.remove("is-source");
    state.panel.scrollTop = 0;
    if (current === state) {
      current = null;
      guard(false);
      root.classList.remove("is-covered");
      if (!flow) place(true);
      focusOn($("a", state.item), state.keyboard);
    }
  }

  function run(state: State, way: 1 | -1) {
    const token = (state.token = {});
    state.phase = way > 0 ? "opening" : "closing";
    for (const animation of state.animations) {
      animation.updatePlaybackRate(way > 0 ? 1 : -1.25);
      animation.play();
    }
    Promise.all(state.animations.map((animation) => animation.finished)).then(
      () => {
        if (state.token !== token || signal.aborted) return;
        if (way > 0) settleOpen(state);
        else settleClosed(state);
      },
      () => {},
    );
  }

  function open(slug: string, { instant = false, keyboard = false } = {}) {
    const panel = panels.get(slug);
    const item = items.find((entry) => entry.dataset.slug === slug);
    if (!panel || !item) return;
    if (current?.slug === slug) {
      if (current.phase === "closing") {
        guard(true);
        run(current, 1);
      }
      return;
    }
    if (current) {
      const previous = current;
      current = null;
      previous.token = null;
      settleClosed(previous);
    }
    if (!flow && shown !== 1) place(true);
    else halt();
    const state: State = (current = { slug, panel, item, animations: [], phase: "open", keyboard });
    panel.classList.add("is-open");
    panel.scrollTop = 0;
    name(slug);
    if (instant) {
      guard(true);
      root.classList.add("is-covered");
      return;
    }
    const specs = compose(panel, item);
    if (!calm.matches) item.classList.add("is-source");
    panel.classList.add("is-moving");
    guard(true);
    state.animations = score(specs);
    run(state, 1);
    focusOn($(".panel-title", panel));
  }

  function close() {
    const state = current;
    if (!state || state.phase === "closing") return;
    name(null);
    root.classList.remove("is-covered");
    if (!state.animations.length) {
      const specs = compose(state.panel, state.item);
      if (!calm.matches) state.item.classList.add("is-source");
      state.panel.classList.add("is-moving");
      state.animations = score(specs);
      for (const animation of state.animations) {
        animation.pause();
        animation.currentTime = Number(animation.effect?.getComputedTiming().endTime ?? 0);
      }
    }
    run(state, -1);
  }

  let leaving = false;
  function leave() {
    if (!current || current.phase === "closing") return;
    if (history.state?.inside) {
      if (!leaving) {
        leaving = true;
        history.back();
      }
      return;
    }
    history.replaceState({ ...history.state, index: true, inside: false }, "", "/projects");
    close();
  }

  for (const item of items) {
    on($("a", item), "click", (event) => {
      const click = event as MouseEvent;
      if (click.metaKey || click.ctrlKey || click.shiftKey || click.button) return;
      click.preventDefault();
      if (leaving) return;
      const slug = item.dataset.slug!;
      if (current?.slug === slug && current.phase !== "closing") return;
      history.pushState({ inside: true, index: true }, "", addressOf(slug));
      open(slug, { keyboard: click.detail === 0 });
    });
  }
  for (const panel of panels.values()) {
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    on($(".panel-close", panel), "click", (event) => {
      const click = event as MouseEvent;
      if (click.metaKey || click.ctrlKey || click.shiftKey) return;
      click.preventDefault();
      if (click.detail === 0 && current) current.keyboard = true;
      leave();
    });
  }
  on(window, "keydown", (event) => {
    if ((event as KeyboardEvent).key !== "Escape" || !current) return;
    event.preventDefault();
    current.keyboard = true;
    leave();
  });
  on(window, "popstate", () => {
    leaving = false;
    const slug = slugHere();
    if (slug) open(slug);
    else if (current) close();
    else name(null);
  });
  // A page restored from memory can wake with a move half done.
  on(window, "pageshow", (event) => {
    if (!(event as PageTransitionEvent).persisted) return;
    leaving = false;
    if (current && current.phase !== "open") for (const animation of current.animations) animation.finish();
  });

  /* ---------- Start ---------- */

  history.scrollRestoration = "manual";
  fit();
  const first = slugHere();
  place(Boolean(first) || shell.dataset.view !== "intro" || Boolean(history.state?.index));
  if (first) open(first, { instant: true });
  shell.classList.add("is-set");
  const settleScroll = () => {
    if (current || root.classList.contains("at-index")) {
      if (!flow) scrollTo(0, end());
      else if (!current) scrollTo(0, directory.offsetTop);
    }
  };
  if (document.readyState === "complete") requestAnimationFrame(settleScroll);
  else on(window, "load", settleScroll);

  let resizing = 0;
  on(window, "resize", () => {
    cancelAnimationFrame(resizing);
    resizing = requestAnimationFrame(() => {
      if (current && current.phase !== "open") for (const animation of current.animations) animation.finish();
      fit();
    });
  });
  document.fonts?.ready.then(() => {
    if (!signal.aborted) fit();
  });
  on(calm, "change", () => location.reload());

  // One quiet hint, only for someone who has not moved yet.
  later(() => {
    if (shown !== 0 || flow || current || calm.matches || document.hidden) return;
    const at = (scale: number) => ({ transform: `scaleX(${scale})` });
    cast.ground.animate([at(short), at(short * 2.6), at(short)], { duration: 1100, easing: "cubic-bezier(.65,0,.35,1)" });
  }, 2800);

  return () => {
    lifetime.abort();
    for (const id of timers) clearTimeout(id);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(glide);
    cancelAnimationFrame(resizing);
    if (current) {
      for (const animation of current.animations) animation.cancel();
      current.panel.classList.remove("is-open", "is-moving");
      current.item.classList.remove("is-source");
      current = null;
    }
    guard(false);
    root.classList.remove("is-covered", "panel-open", "at-index", "is-flow");
    shell.classList.remove("is-set");
  };
}
