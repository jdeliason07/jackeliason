/**
 * The homepage stage (components/stage/Stage.tsx). The round button opens the index, a drawer
 * that grows out of the button as a circle, and a row of the index opens in place into its panel.
 * Both run on the browser's own history and Web Animations; nothing here re-renders React.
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
  // download), leaving a plain page. Starting late, take the stage back.
  root.classList.add("js");
  const main = $("main", shell);
  const bar = $(".stage-bar");
  const menu = $<HTMLAnchorElement>(".menu");
  const scrim = $(".scrim");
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

  const modified = (event: Event) => {
    const click = event as MouseEvent;
    return click.metaKey || click.ctrlKey || click.shiftKey || click.button > 0;
  };

  type Spec = { element: Element; frames: Keyframe[]; delay: number; duration: number; easing: string };
  const unfold = "cubic-bezier(.66,0,.12,1)";
  const settle = "cubic-bezier(.22,1,.36,1)";

  // Every part shares one length, so the whole group can turn around at any moment and stay together.
  function score(specs: Spec[]): Animation[] {
    const length = Math.max(...specs.map((spec) => spec.delay + spec.duration));
    return specs.map(({ element, frames, delay, duration, easing }) =>
      element.animate(frames, { delay, duration, easing, endDelay: length - delay - duration, fill: "both" }),
    );
  }
  function toEnd(animations: Animation[]) {
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    }
  }

  const focusOn = (element: HTMLElement, keyboard = false) =>
    element.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions);

  /* ---------- The button and the drawer ---------- */

  type Drawer = { animations: Animation[]; phase: "opening" | "open" | "closing"; token?: object | null };
  let drawer: Drawer | null = null;

  function drawerSpecs(): Spec[] {
    const specs: Spec[] = [];
    const add = (element: Element | null, frames: Keyframe[], delay: number, duration: number, easing = unfold) => {
      if (element) specs.push({ element, frames, delay, duration, easing });
    };
    if (calm.matches) {
      add(directory, [{ opacity: 0 }, { opacity: 1 }], 0, 180, "linear");
      add(scrim, [{ opacity: 0 }, { opacity: 1 }], 0, 180, "linear");
      return specs;
    }

    // The drawer grows out of the button as a circle, and the page behind it steps back.
    const button = menu.getBoundingClientRect();
    const box = directory.getBoundingClientRect();
    const x = button.left + button.width / 2 - box.left;
    const y = button.top + button.height / 2 - box.top;
    const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 2;
    const from = button.width / 2 - 4;
    add(
      directory,
      [{ clipPath: `circle(${from}px at ${x}px ${y}px)` }, { clipPath: `circle(${reach}px at ${x}px ${y}px)` }],
      0,
      780,
    );
    add(scrim, [{ opacity: 0 }, { opacity: 1 }], 0, 520, "linear");
    add(main, [{ transform: "none" }, { transform: "translateX(-2.5vw) scale(.985)" }], 0, 900, settle);

    // Then the index writes itself in, a row at a time.
    add($(".line", heading), [{ transform: "translateY(112%)" }, { transform: "none" }], 260, 620, settle);
    items.forEach((item, i) => {
      add($(".item-rule", item), [{ transform: "scaleX(0)" }, { transform: "none" }], 240 + i * 70, 760);
      add($(".item-no", item), [{ opacity: 0 }, { opacity: 1 }], 380 + i * 70, 320, "linear");
      add($(".item-rise", item), [{ transform: "translateY(122%)" }, { transform: "none" }], 300 + i * 80, 760, settle);
      for (const end of [$(".item-label", item), $(".expand", item)])
        add(end, [{ opacity: 0, transform: "translateX(-10px)" }, { opacity: 1, transform: "none" }], 560 + i * 60, 420, settle);
    });
    return specs;
  }

  function showDrawer(on: boolean) {
    root.classList.toggle("menu-open", on);
    main.inert = on;
    $(".skip").inert = on;
    directory.inert = !on;
    menu.setAttribute("aria-expanded", String(on));
    menu.setAttribute("aria-label", on ? "Close the index" : "Open the index");
    menu.setAttribute("href", on ? "/" : "/projects");
  }

  function runDrawer(state: Drawer, way: 1 | -1) {
    const token = (state.token = {});
    state.phase = way > 0 ? "opening" : "closing";
    root.classList.toggle("menu-moving", true);
    for (const animation of state.animations) {
      animation.updatePlaybackRate(way > 0 ? 1 : -1.4);
      animation.play();
    }
    Promise.all(state.animations.map((animation) => animation.finished)).then(
      () => {
        if (state.token !== token || signal.aborted) return;
        for (const animation of state.animations) animation.cancel();
        state.animations = [];
        root.classList.remove("menu-moving");
        if (way > 0) state.phase = "open";
        else {
          drawer = null;
          root.classList.remove("menu-shown");
        }
      },
      () => {},
    );
  }

  function openDrawer({ instant = false, keyboard = false } = {}) {
    if (drawer && drawer.phase !== "closing") return;
    showDrawer(true);
    root.classList.add("menu-shown");
    name(null);
    if (instant) {
      if (drawer) for (const animation of drawer.animations) animation.cancel();
      root.classList.remove("menu-moving");
      drawer = { animations: [], phase: "open" };
      return;
    }
    if (drawer) runDrawer(drawer, 1);
    else {
      drawer = { animations: score(drawerSpecs()), phase: "opening" };
      runDrawer(drawer, 1);
    }
    if (keyboard) focusOn($("a", items[0]), true);
    else focusOn(heading);
  }

  function closeDrawer({ instant = false } = {}) {
    if (!drawer || drawer.phase === "closing") return;
    showDrawer(false);
    name(null);
    const state = drawer;
    if (instant || calm.matches) {
      for (const animation of state.animations) animation.cancel();
      drawer = null;
      root.classList.remove("menu-shown", "menu-moving");
      if (!instant) focusOn(menu);
      return;
    }
    if (!state.animations.length) {
      state.animations = score(drawerSpecs());
      toEnd(state.animations);
    }
    runDrawer(state, -1);
    focusOn(menu);
  }

  let leavingMenu = false;
  function leaveDrawer() {
    if (!drawer || drawer.phase === "closing") return;
    if (history.state?.menu && !current) {
      if (!leavingMenu) {
        leavingMenu = true;
        history.back();
      }
      return;
    }
    history.replaceState({ ...history.state, menu: false, inside: false }, "", "/");
    closeDrawer();
  }

  for (const link of $$<HTMLAnchorElement>("[data-menu]")) {
    on(link, "click", (event) => {
      if (modified(event)) return;
      event.preventDefault();
      const keyboard = (event as MouseEvent).detail === 0 || link !== menu;
      if (drawer && drawer.phase !== "closing") leaveDrawer();
      else {
        history.pushState({ menu: true }, "", "/projects");
        openDrawer({ keyboard });
      }
    });
  }
  on(scrim, "click", leaveDrawer);

  // The button leans toward the pointer.
  on(menu, "pointermove", (event) => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType !== "mouse") return;
    const box = menu.getBoundingClientRect();
    menu.style.setProperty("--mx", `${((pointer.clientX - box.left) / box.width - 0.5) * 14}px`);
    menu.style.setProperty("--my", `${((pointer.clientY - box.top) / box.height - 0.5) * 14}px`);
  });
  on(menu, "pointerleave", () => {
    menu.style.removeProperty("--mx");
    menu.style.removeProperty("--my");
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
  const accent = getComputedStyle(root).getPropertyValue("--sage-rgb").trim() || "21,93,51";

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

  const direct = new Set(["about"]);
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
    directory.inert = on || !drawer;
    bar.inert = on;
    root.classList.toggle("panel-open", on);
  }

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
    // A panel always opens out of its row, so the index is open beneath it.
    if (!drawer || drawer.phase !== "open") openDrawer({ instant: true });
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
      toEnd(state.animations);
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
    history.replaceState({ ...history.state, menu: false, inside: false }, "", "/projects");
    close();
  }

  for (const item of items) {
    on($("a", item), "click", (event) => {
      if (modified(event)) return;
      event.preventDefault();
      if (leaving) return;
      const slug = item.dataset.slug!;
      if (current?.slug === slug && current.phase !== "closing") return;
      history.pushState({ inside: true }, "", addressOf(slug));
      open(slug, { keyboard: (event as MouseEvent).detail === 0 });
    });
  }
  for (const panel of panels.values()) {
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    on($(".panel-close", panel), "click", (event) => {
      if (modified(event)) return;
      event.preventDefault();
      if ((event as MouseEvent).detail === 0 && current) current.keyboard = true;
      leave();
    });
  }
  on(window, "keydown", (event) => {
    if ((event as KeyboardEvent).key !== "Escape") return;
    if (current) {
      event.preventDefault();
      current.keyboard = true;
      leave();
    } else if (drawer && drawer.phase !== "closing") {
      event.preventDefault();
      leaveDrawer();
    }
  });

  // Back and forward: the address says what should be showing.
  function follow() {
    leaving = false;
    leavingMenu = false;
    const slug = slugHere();
    if (slug) return open(slug);
    if (location.pathname === "/projects") {
      if (current) close();
      openDrawer();
    } else if (current) {
      // Straight from a panel to the essays: both go at once.
      const state = current;
      state.token = null;
      settleClosed(state);
      closeDrawer({ instant: true });
      focusOn(main);
    } else closeDrawer();
    name(null);
  }
  on(window, "popstate", follow);

  // A page restored from memory can wake with a move half done.
  on(window, "pageshow", (event) => {
    if (!(event as PageTransitionEvent).persisted) return;
    leaving = false;
    leavingMenu = false;
    if (current && current.phase !== "open") for (const animation of current.animations) animation.finish();
    if (drawer && drawer.phase !== "open") for (const animation of drawer.animations) animation.finish();
  });

  let resizing = 0;
  on(window, "resize", () => {
    cancelAnimationFrame(resizing);
    resizing = requestAnimationFrame(() => {
      if (current && current.phase !== "open") for (const animation of current.animations) animation.finish();
      if (drawer && drawer.phase !== "open") for (const animation of drawer.animations) animation.finish();
    });
  });
  on(calm, "change", () => location.reload());

  /* ---------- Start ---------- */

  showDrawer(false);
  const first = slugHere();
  if (first) open(first, { instant: true });
  else if (shell.dataset.view === "index" || location.pathname === "/projects") openDrawer({ instant: true });
  shell.classList.add("is-set");

  return () => {
    lifetime.abort();
    cancelAnimationFrame(resizing);
    if (current) {
      for (const animation of current.animations) animation.cancel();
      current.panel.classList.remove("is-open", "is-moving");
      current.item.classList.remove("is-source");
      current = null;
    }
    if (drawer) for (const animation of drawer.animations) animation.cancel();
    drawer = null;
    main.inert = false;
    directory.inert = false;
    bar.inert = false;
    root.classList.remove("is-covered", "panel-open", "menu-open", "menu-shown", "menu-moving");
    shell.classList.remove("is-set");
  };
}
