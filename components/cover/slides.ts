/**
 * The cover's photos, one at a time. Each holds the screen for a while, then the next fades in
 * over it. A photo is fetched only when it's about to be needed, so a visitor who scrolls on
 * never pays for the rest. Which one comes first is chosen in Cover.tsx, before the page paints.
 */

const HOLD = 10_000; // milliseconds on screen
const FADE = 2_400; // the fade itself, as in cover.css

export function startSlides(cover: HTMLElement) {
  const root = document.documentElement;
  const slides = [...cover.querySelectorAll<HTMLImageElement>(".slide[data-src]")];
  let now = Math.max(0, slides.findIndex((slide) => slide.hasAttribute("src")));
  let timer = 0;
  let paused = false;
  let stopped = false;
  let inView = true;
  const seen = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting));
  seen.observe(cover);

  const wait = () => {
    clearTimeout(timer);
    if (!paused && !stopped && slides.length > 1) timer = window.setTimeout(turn, HOLD);
  };

  async function turn() {
    // Nobody is looking, or something is in front of it: try again later.
    if (document.hidden || !inView || root.matches(".menu-shown, .is-resting")) return wait();
    const next = (now + 1) % slides.length;
    const slide = slides[next];
    if (!slide.hasAttribute("src")) {
      slide.srcset = slide.dataset.srcset ?? "";
      slide.src = slide.dataset.src!;
    }
    try {
      await slide.decode();
    } catch {
      // It didn't load. Carry on without it.
      slides.splice(next, 1);
      if (next < now) now--;
      return wait();
    }
    if (paused || stopped) return;
    const last = slides[now];
    last.classList.replace("is-on", "was-on");
    last.setAttribute("aria-hidden", "true");
    slide.classList.add("is-on");
    slide.removeAttribute("aria-hidden");
    window.setTimeout(() => last.classList.remove("was-on"), FADE);
    now = next;
    wait();
  }

  wait();
  return {
    pause(on: boolean) {
      paused = on;
      wait();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      seen.disconnect();
    },
  };
}
