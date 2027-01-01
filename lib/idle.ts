/**
 * When the homepage may drift off into Trajectory by itself, and when it must not. Pure rules and
 * a small timer, so they can be tested without a browser.
 */

/** Seconds without a touch before it starts. */
export const IDLE_AFTER = 75;

export const SETTING = "jackeliason:screensaver";

export type Scene = {
  /** The visitor turned it on, on this device. It is off until they do. */
  enabled: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  /** The tab is showing, and has the keyboard. */
  visible: boolean;
  focused: boolean;
  /** The cover, and not an essay, is what's on screen. */
  coverInView: boolean;
  /** The index, a venture, About, or a dialog is open. */
  somethingOpen: boolean;
  typing: boolean;
  selecting: boolean;
  playing: boolean;
};

export function mayRest(scene: Scene): boolean {
  return (
    scene.enabled &&
    !scene.reducedMotion &&
    !scene.saveData &&
    scene.visible &&
    scene.focused &&
    scene.coverInView &&
    !scene.somethingOpen &&
    !scene.typing &&
    !scene.selecting &&
    !scene.playing
  );
}

type Clock = { set: (run: () => void, ms: number) => number; clear: (timer: number) => void };

/**
 * Counts up from the last touch. When time is up it looks at the scene once: if resting isn't
 * allowed it starts the count again. After waking it waits for the next ordinary touch.
 */
export function idleTimer({ scene, rest, clock, after = IDLE_AFTER }: { scene: () => Scene; rest: () => void; clock: Clock; after?: number }) {
  let timer: number | null = null;
  let resting = false;
  const cancel = () => {
    if (timer !== null) clock.clear(timer);
    timer = null;
  };
  const count = () => {
    cancel();
    timer = clock.set(() => {
      timer = null;
      if (!mayRest(scene())) return count();
      resting = true;
      rest();
    }, after * 1000);
  };
  return {
    /** Any ordinary interaction. */
    touch: () => {
      if (!resting) count();
    },
    /** It was dismissed. The touch that dismissed it doesn't count as the next one. */
    wake: () => {
      cancel();
      resting = false;
    },
    stop: cancel,
  };
}

/** A mouse left on a desk jitters. Waking takes a movement someone meant. */
export function deliberateMove(pixels = 12) {
  let from: { x: number; y: number } | null = null;
  return (x: number, y: number): boolean => {
    from ??= { x, y };
    return Math.hypot(x - from.x, y - from.y) >= pixels;
  };
}
