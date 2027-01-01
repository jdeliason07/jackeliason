/**
 * Where a visitor stopped, kept only in their own browser. Nothing here is ever sent anywhere.
 * A chapter remembers the paragraph; an episode remembers the second when the player can say
 * it, and otherwise only that it was opened.
 */

export type Mark = {
  title: string;
  /** When it was last open, for picking the most recent. */
  at: number;
  /** Chapters: which block of the text, how far into it, and how far through the whole. */
  block?: number;
  into?: number;
  share?: number;
  /** Episodes with a direct video. */
  seconds?: number;
  done?: boolean;
};
type Marks = Record<string, Mark>;
type Store = Pick<Storage, "getItem" | "setItem">;

const KEY = "jackeliason:places";
const KEEP = 60;

export function readMarks(store: Store): Marks {
  try {
    const marks = JSON.parse(store.getItem(KEY) ?? "{}");
    return marks && typeof marks === "object" && !Array.isArray(marks) ? marks : {};
  } catch {
    return {};
  }
}

export function saveMark(store: Store, ref: string, mark: Mark): void {
  const marks = { ...readMarks(store), [ref]: mark };
  const kept = Object.entries(marks).sort(([, a], [, b]) => b.at - a.at).slice(0, KEEP);
  try {
    store.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Storage is full or turned off: the page works the same without a bookmark.
  }
}

export type Listed = { ref: string; title: string; href: string };

/**
 * What to offer someone who comes back to a series, given what's published, in order: the one
 * they left part way, or the one after the last they finished. Null when there's nothing to resume.
 */
export function resumeFrom(marks: Marks, listed: Listed[]): { title: string; href: string; seconds?: number; next: boolean } | null {
  const last = listed
    .map((work, i) => ({ work, i, mark: marks[work.ref] }))
    .filter((each) => each.mark)
    .sort((a, b) => b.mark.at - a.mark.at)[0];
  if (!last) return null;
  if (last.mark.done) {
    const next = listed[last.i + 1];
    return next ? { title: next.title, href: next.href, next: true } : null;
  }
  const chapter = last.mark.share !== undefined;
  if (chapter && last.mark.share! < 0.02) return null;
  return { title: last.work.title, href: chapter ? `${last.work.href}#resume` : last.work.href, seconds: last.mark.seconds, next: false };
}
