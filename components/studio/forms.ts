import type { Format, LocalDraft } from "@/lib/drafts";
import { dropEmptySections, joinBody, type Parts } from "@/lib/works/body";
import { isSlug, kinds, type Kind } from "@/lib/works/kinds";
import { fieldsOf, validateNow, validateWork, type Fields } from "@/lib/works/rules";

/**
 * What the studio asks for, format by format, and the way between what's typed in the form and
 * what goes in the file. Pure, so it's tested directly.
 */

export type Values = Record<string, string | boolean | string[]>;
export type Piece = Parts & { kind: Format; slug: string; sha?: string; values: Values };

export type Ask = {
  key: string;
  label: string;
  as: "text" | "date" | "number" | "check" | "area" | "photo";
  hint?: string;
};

const when: Ask[] = [
  { key: "happened", label: "When it happened", as: "text", hint: "A year, a month, or a day: 2026, 2026-07, or 2026-07-14" },
  { key: "until", label: "Until", as: "text", hint: "If it went on for a while" },
  { key: "approximate", label: "That’s approximate", as: "check" },
  { key: "period", label: "Or the period, in your words", as: "text", hint: "Shown instead of the dates" },
  { key: "place", label: "Place", as: "text" },
];
const updated: Ask = { key: "updated", label: "Updated", as: "date", hint: "After a real revision" };
const order: Ask = { key: "order", label: "Order", as: "text", hint: "Only if it should be read somewhere other than its number. 2.5 falls between 2 and 3." };

/** `first` is always on screen; `more` is folded away. Title, address, and summary come before either. */
export const asks: Record<Kind, { first: Ask[]; more: Ask[] }> = {
  chapter: {
    first: [{ key: "number", label: "Chapter number", as: "number" }, { key: "date", label: "Published", as: "date" }, ...when],
    more: [{ key: "part", label: "Part of the book", as: "text", hint: "e.g. Part one" }, { key: "written", label: "Written", as: "date" }, updated, order],
  },
  episode: {
    first: [
      { key: "youtube", label: "YouTube link", as: "text" },
      { key: "number", label: "Episode number", as: "number" },
      { key: "date", label: "Released", as: "date" },
      { key: "poster", label: "Still", as: "photo" },
      { key: "posterAlt", label: "What the still shows", as: "text", hint: "Read aloud to people who can’t see it" },
      { key: "runtime", label: "Running time", as: "text", hint: "12:30 or 1:02:09" },
      ...when,
    ],
    more: [
      { key: "filmed", label: "Filmed", as: "text", hint: "In your words, e.g. July and August 2026" },
      { key: "credits", label: "Credits", as: "area", hint: "One to a line" },
      { key: "season", label: "Season", as: "number" },
      { key: "aspect", label: "Shape of the picture", as: "text", hint: "16:9 unless you say otherwise; 9:16 is upright" },
      { key: "video", label: "Direct video link", as: "text", hint: "An https mp4, instead of YouTube" },
      { key: "captions", label: "Captions file", as: "text", hint: "A .vtt in public/, for a direct video" },
      updated,
      order,
    ],
  },
  essay: { first: [{ key: "date", label: "Date", as: "date" }], more: [updated] },
  letter: { first: [{ key: "year", label: "The year it looks back on", as: "number" }, { key: "date", label: "Date", as: "date" }], more: [updated] },
  experiment: {
    first: [
      { key: "date", label: "Date", as: "date" },
      { key: "method", label: "What I did", as: "area" },
      { key: "observations", label: "What I noticed", as: "area" },
      { key: "result", label: "What happened", as: "area" },
      { key: "changed", label: "What changed", as: "area" },
    ],
    more: [updated],
  },
};

const NOW_START = ["Working on", "Learning", "Struggling with", "Looking forward to", "Changed my mind about"].map((heading) => `## ${heading}\n\n`).join("\n");

export const formatName = (format: Format) => (format === "now" ? "Now" : kinds[format].one.replace(/^./, (letter) => letter.toUpperCase()));

export function blank(format: Format, today: string, next = 1): Piece {
  const values: Values = format === "now" ? { updated: today } : { date: today, related: [], sameMoment: [] };
  if (format === "chapter" || format === "episode") values.number = String(next);
  if (format === "letter") values.year = today.slice(0, 4);
  return { kind: format, slug: format === "now" ? "now" : "", values, text: format === "now" ? NOW_START : "", postscripts: [], transcript: "" };
}

/** From a file's fields to what the form shows. */
export function toValues(fields: Record<string, unknown>): Values {
  const values: Values = { related: [], sameMoment: [] };
  for (const [key, value] of Object.entries(fields)) {
    if (key === "credits") values.credits = (value as string[]).join("\n");
    else if (Array.isArray(value)) values[key] = value as string[];
    else if (typeof value === "boolean") values[key] = value;
    else if (value !== undefined && value !== null) values[key] = String(value);
  }
  return values;
}

/**
 * From the form to a file's fields. Everything the form shows is sent, empty or not, so clearing
 * a field clears it; anything the form doesn't know about is left out, so it's kept as it was.
 */
export function toFields(format: Format, values: Values): Record<string, unknown> {
  if (format === "now") return { updated: values.updated || null };
  const fields: Record<string, unknown> = {};
  for (const [key, { type }] of Object.entries(fieldsOf[format])) {
    if (key === "draft" || !(key in values)) continue;
    const value = values[key];
    if (type === "whole" || type === "number") {
      const text = String(value).trim();
      fields[key] = text === "" ? null : Number.isFinite(Number(text)) ? Number(text) : text;
    } else if (type === "lines") {
      const lines = String(value).split("\n").map((line) => line.trim()).filter(Boolean);
      fields[key] = lines.length ? lines : null;
    } else if (typeof value === "string") fields[key] = value.trim() || null;
    else fields[key] = value;
  }
  return fields;
}

/** The text as it will be published. */
export const finalText = (piece: Piece) => (piece.kind === "now" ? dropEmptySections(piece.text) : piece.text);

/** The same rules as the build, before anything is sent. */
export function check(piece: Piece): { fields?: Fields; problems: string[] } {
  const body = joinBody({ ...piece, text: finalText(piece) });
  const data = Object.fromEntries(Object.entries(toFields(piece.kind, piece.values)).filter(([, value]) => value !== null));
  if (piece.kind === "now") return { problems: validateNow(data, body).problems };
  const { fields, problems } = validateWork(piece.kind, data, body, piece.slug);
  if (!isSlug(piece.slug)) problems.unshift("the address can use lowercase letters, numbers, and single hyphens only");
  return { fields: problems.length ? undefined : fields, problems };
}

/** What would help people who can't see or hear it. None of these stop it being published. */
export function stillMissing(piece: Piece): string[] {
  const missing: string[] = [];
  const has = (key: string) => Boolean(piece.values[key]);
  if (piece.kind === "episode") {
    if (!piece.transcript.trim()) missing.push("A transcript, for anyone who can’t hear it");
    if (has("video") && !has("captions")) missing.push("Captions, for anyone who can’t hear it");
    if (has("youtube")) missing.push("Captions are set on YouTube: check that they’re on, and right");
    if (!has("poster")) missing.push("A still. Without one, the title stands in for it");
    if (!has("runtime")) missing.push("The running time");
  }
  const silent = [...joinBody(piece).matchAll(/!\[\s*\]\(/g)].length;
  if (silent) missing.push(`${silent === 1 ? "A photo in the text has" : `${silent} photos in the text have`} no description. Write it between the square brackets`);
  return missing;
}

export const fromDraft = (draft: LocalDraft): Piece => ({
  kind: draft.kind,
  slug: draft.slug,
  sha: draft.sha,
  values: draft.fields as Values,
  text: draft.text,
  postscripts: draft.postscripts,
  transcript: draft.transcript,
});

export const toDraft = (piece: Piece, id: string, savedAt: number): LocalDraft => {
  const { values, slug, ...rest } = piece;
  // A half-typed address isn't an address yet.
  return { ...rest, slug: isSlug(slug) ? slug : "", fields: values, id, savedAt };
};
