import { isKind, isSlug, type Kind } from "./works/kinds";
import type { Parts } from "./works/body";

/**
 * Unpublished writing, kept in this browser and nowhere else. Nothing here is ever sent: the
 * studio renders previews in the browser, and only Publish talks to the repository, which is
 * public. Clearing the browser's data deletes these, so they can be exported and restored.
 */

export type Format = Kind | "now";

export type LocalDraft = Parts & {
  id: string;
  kind: Format;
  slug: string;
  /** The published version this was started from, so a later change to it is noticed. */
  sha?: string;
  fields: Record<string, unknown>;
  savedAt: number;
};

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "jackeliason:drafts";
const LIMIT = 300;

export function isDraft(value: unknown): value is LocalDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  const text = (key: string) => typeof draft[key] === "string";
  return (
    text("id") &&
    (isKind(draft.kind) || draft.kind === "now") &&
    text("slug") &&
    (draft.slug === "" || isSlug(draft.slug as string)) &&
    (draft.sha === undefined || text("sha")) &&
    Boolean(draft.fields) &&
    typeof draft.fields === "object" &&
    !Array.isArray(draft.fields) &&
    text("text") &&
    text("transcript") &&
    Array.isArray(draft.postscripts) &&
    draft.postscripts.every((note) => note && typeof note.date === "string" && typeof note.text === "string") &&
    typeof draft.savedAt === "number"
  );
}

/** Every draft on this device, newest first. Anything unreadable is left alone rather than thrown away. */
export function listDrafts(store: Store): LocalDraft[] {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isDraft).sort((a, b) => b.savedAt - a.savedAt) : [];
  } catch {
    return [];
  }
}

/** Saves, and reads back to be sure. Returns false when the browser refused or ran out of room. */
function keep(store: Store, drafts: LocalDraft[]): boolean {
  const text = JSON.stringify(drafts.slice(0, LIMIT));
  try {
    store.setItem(KEY, text);
    return store.getItem(KEY) === text;
  } catch {
    return false;
  }
}

export const saveDraft = (store: Store, draft: LocalDraft): boolean =>
  keep(store, [draft, ...listDrafts(store).filter((each) => each.id !== draft.id)]);

export const deleteDraft = (store: Store, id: string): boolean => keep(store, listDrafts(store).filter((each) => each.id !== id));

const LABEL = "jackeliason.com drafts";

export const exportDrafts = (drafts: LocalDraft[]): string => JSON.stringify({ about: LABEL, version: 1, drafts }, null, 2);

/**
 * Brings drafts back from an exported file. A draft already here that differs is kept as it is,
 * and the one from the file comes in beside it, so restoring never overwrites anything.
 */
export function restoreDrafts(store: Store, text: string, newId: () => string): { added: number; same: number; error?: string } {
  let incoming: unknown;
  try {
    const file = JSON.parse(text) as { about?: string; drafts?: unknown };
    if (file?.about !== LABEL || !Array.isArray(file.drafts)) throw new Error();
    incoming = file.drafts;
  } catch {
    return { added: 0, same: 0, error: "That isn’t a file of drafts exported from here." };
  }
  const list = incoming as unknown[];
  if (!list.every(isDraft)) return { added: 0, same: 0, error: "That file is damaged, so nothing was restored." };
  const here = listDrafts(store);
  const added: LocalDraft[] = [];
  let same = 0;
  for (const draft of list) {
    const twin = here.find((each) => each.id === draft.id);
    if (!twin) added.push(draft);
    else if (JSON.stringify({ ...twin, savedAt: 0 }) === JSON.stringify({ ...draft, savedAt: 0 })) same += 1;
    else added.push({ ...draft, id: newId() });
  }
  if (added.length && !keep(store, [...added, ...here])) return { added: 0, same, error: "There isn’t room in this browser to restore them." };
  return { added: added.length, same };
}
