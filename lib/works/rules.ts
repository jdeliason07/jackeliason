import { splitBody } from "./body";
import { isSlug, kinds, parseRef, type Kind, type Ref } from "./kinds";
import { aspectRatio, runtimeSeconds, youtubeId } from "./media";
import { isDay, isWhen } from "./when";

/**
 * The rules every work's frontmatter must meet. Shared by the build (lib/content.ts), which
 * fails on a broken file, and the studio (app/api/editor), which refuses to save one, so the
 * studio can never commit something that would break a deploy. Pure functions only.
 */

/** Everything a work can say about itself. Which fields apply depends on its kind. */
export type Fields = {
  title: string;
  /** One line: under the title, and in search results, link previews, and feeds. */
  summary: string;
  /** When it was published, YYYY-MM-DD. */
  date: string;
  /** Last substantive revision, YYYY-MM-DD. */
  updated?: string;
  draft: boolean;
  /** Works to link to. Write each link once, on either side. */
  related: Ref[];
  /** Works that tell the same moment, grouped together on the timeline. Linked both ways too. */
  sameMoment: Ref[];

  /** The chapter's or episode's number, as printed. */
  number?: number;
  /** Where it falls in the telling, when that isn't its number. Decimals slot between two others. */
  order?: number;
  /** When it happened: a year, a month, or a day. */
  happened?: string;
  until?: string;
  approximate?: boolean;
  /** The period in your own words, e.g. "The summer before college". */
  period?: string;
  place?: string;

  /** Chapters: a part of the book, and when it was written. */
  part?: string;
  written?: string;

  /** Episodes. */
  season?: number;
  /** An 11-character YouTube id; a link is accepted and trimmed to its id. */
  youtube?: string;
  /** A direct https video file, when it isn't on YouTube. */
  video?: string;
  /** A .vtt captions file under public/, for a direct video. */
  captions?: string;
  poster?: string;
  posterAlt?: string;
  runtime?: string;
  aspect?: string;
  filmed?: string;
  credits: string[];

  /** Letters. */
  year?: number;

  /** Experiments. */
  method?: string;
  observations?: string;
  result?: string;
  changed?: string;
};

type Type = "text" | "day" | "when" | "flag" | "whole" | "number" | "refs" | "lines" | "image" | "captions" | "youtube" | "video" | "runtime" | "aspect";
type Spec = { type: Type; required?: true };

const shared: Record<string, Spec> = {
  title: { type: "text", required: true },
  date: { type: "day", required: true },
  summary: { type: "text", required: true },
  updated: { type: "day" },
  draft: { type: "flag" },
  related: { type: "refs" },
  sameMoment: { type: "refs" },
};
const inLife: Record<string, Spec> = {
  number: { type: "whole", required: true },
  order: { type: "number" },
  happened: { type: "when" },
  until: { type: "when" },
  approximate: { type: "flag" },
  period: { type: "text" },
  place: { type: "text" },
};

/** The fields each kind accepts, in the order they're written to its file. */
export const fieldsOf: Record<Kind, Record<string, Spec>> = {
  chapter: { ...shared, ...inLife, part: { type: "text" }, written: { type: "day" } },
  episode: {
    ...shared,
    ...inLife,
    season: { type: "whole" },
    youtube: { type: "youtube" },
    video: { type: "video" },
    captions: { type: "captions" },
    poster: { type: "image" },
    posterAlt: { type: "text" },
    runtime: { type: "runtime" },
    aspect: { type: "aspect" },
    filmed: { type: "text" },
    credits: { type: "lines" },
  },
  essay: shared,
  letter: { ...shared, year: { type: "whole" } },
  experiment: { ...shared, method: { type: "text" }, observations: { type: "text" }, result: { type: "text" }, changed: { type: "text" } },
};

const show = (value: unknown) => JSON.stringify(value);
const missing = (value: unknown) => value === undefined || value === null || value === "";

export function unknownFields(data: Record<string, unknown>, allowed: string[]): string[] {
  return Object.keys(data)
    .filter((key) => !allowed.includes(key))
    .map((key) => `unknown field "${key}" (allowed: ${allowed.join(", ")})`);
}

/** YAML turns an unquoted 2026-11-23 into a Date at UTC midnight, and an unquoted 2026 into a number. */
function plain(value: unknown): unknown {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const iso = value.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
  }
  return value;
}

/** A path to a file under public/, with no way out of it. */
function publicPath(value: string, types: RegExp): boolean {
  return /^\/[\w\-./]+$/.test(value) && !value.includes("..") && !value.includes("//") && types.test(value);
}

const readers: Record<Type, (value: unknown, key: string) => { value?: unknown; problem?: string }> = {
  text: (value, key) => {
    if (typeof value !== "string") return { problem: `"${key}" must be text; wrap it in quotes (got ${show(value)})` };
    return value.trim() ? { value: value.trim() } : { problem: `"${key}" is empty` };
  },
  day: (value, key) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return { problem: `"${key}" must be a date in YYYY-MM-DD format (got ${show(value)})` };
    }
    return isDay(value) ? { value } : { problem: `"${key}" is not a real calendar date (got ${show(value)})` };
  },
  when: (value, key) => {
    const text = typeof value === "number" ? String(value) : value;
    return typeof text === "string" && isWhen(text)
      ? { value: text }
      : { problem: `"${key}" must be a year, a month, or a day: "2026", "2026-07", or "2026-07-14" (got ${show(value)})` };
  },
  flag: (value, key) =>
    typeof value === "boolean" ? { value } : { problem: `"${key}" must be true or false, without quotes (got ${show(value)})` },
  whole: (value, key) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10_000
      ? { value }
      : { problem: `"${key}" must be a whole number, without quotes (got ${show(value)})` },
  number: (value, key) =>
    typeof value === "number" && Number.isFinite(value) ? { value } : { problem: `"${key}" must be a number, without quotes (got ${show(value)})` },
  refs: (value, key) => {
    if (!Array.isArray(value)) return { problem: `"${key}" must be a list, e.g. ["episode/first-light"] (got ${show(value)})` };
    const bad = value.find((ref) => typeof ref !== "string" || !parseRef(ref));
    return bad === undefined
      ? { value: [...new Set(value as string[])] }
      : { problem: `"${key}" has ${show(bad)}; write the kind, a slash, then its URL, e.g. "episode/first-light" (kinds: ${Object.keys(kinds).join(", ")})` };
  },
  lines: (value, key) =>
    Array.isArray(value) && value.every((line) => typeof line === "string" && line.trim())
      ? { value: value.map((line: string) => line.trim()) }
      : { problem: `"${key}" must be a list of lines of text (got ${show(value)})` },
  image: (value, key) =>
    typeof value === "string" && publicPath(value, /\.(jpe?g|png|webp|avif)$/i)
      ? { value }
      : { problem: `"${key}" must be a jpg, png, webp, or avif in public/, e.g. "/documentary/first-light/poster.jpg" (got ${show(value)})` },
  captions: (value, key) =>
    typeof value === "string" && publicPath(value, /\.vtt$/i)
      ? { value }
      : { problem: `"${key}" must be a .vtt file in public/, e.g. "/documentary/first-light/captions.vtt" (got ${show(value)})` },
  youtube: (value, key) => {
    const id = typeof value === "string" ? youtubeId(value) : null;
    return id ? { value: id } : { problem: `"${key}" must be a YouTube link or its 11-character id (got ${show(value)})` };
  },
  video: (value, key) => {
    try {
      const url = new URL(String(value));
      if (url.protocol === "https:" && !url.username && /\.(mp4|webm|m4v|mov)$/i.test(url.pathname)) return { value: url.href };
    } catch {}
    return { problem: `"${key}" must be an https link straight to an mp4 or webm file (got ${show(value)})` };
  },
  runtime: (value, key) =>
    typeof value === "string" && runtimeSeconds(value) !== null
      ? { value: value.trim() }
      : { problem: `"${key}" must be minutes and seconds in quotes, e.g. "12:30" or "1:02:09" (got ${show(value)})` },
  aspect: (value, key) =>
    typeof value === "string" && aspectRatio(value)
      ? { value: value.trim() }
      : { problem: `"${key}" must be width and height in quotes, e.g. "16:9" (got ${show(value)})` },
};

/** Checks a work's frontmatter and body; returns the clean fields, or what's wrong. */
export function validateWork(
  kind: Kind,
  data: Record<string, unknown>,
  body: string,
  slug?: string,
): { fields?: Fields; problems: string[] } {
  const specs = fieldsOf[kind];
  const problems = unknownFields(data, Object.keys(specs));
  const fields: Record<string, unknown> = { draft: false, related: [], sameMoment: [], credits: [] };

  for (const [key, spec] of Object.entries(specs)) {
    const value = plain(data[key]);
    if (missing(value)) {
      if (spec.required) problems.push(`"${key}" is required${spec.type === "day" ? ", in YYYY-MM-DD format" : ""}`);
      continue;
    }
    const read = readers[spec.type](value, key);
    if (read.problem) problems.push(read.problem);
    else fields[key] = read.value;
  }

  const f = fields as Fields;
  if (f.date && f.updated && f.updated < f.date) problems.push(`"updated" (${f.updated}) is earlier than "date" (${f.date})`);
  if (f.until && !f.happened) problems.push(`"until" needs "happened", the date it began`);
  if (f.until && f.happened && f.until < f.happened) problems.push(`"until" (${f.until}) is earlier than "happened" (${f.happened})`);
  for (const key of ["related", "sameMoment"] as const) {
    if (slug && f[key].includes(`${kind}/${slug}`)) problems.push(`"${key}" links this ${kinds[kind].one} to itself`);
  }
  if (kind === "episode") {
    if (!f.youtube && !f.video) problems.push(`an episode needs "youtube" or "video"`);
    if (f.youtube && f.video) problems.push(`use "youtube" or "video", not both`);
    if (f.poster && !f.posterAlt) problems.push(`"posterAlt" is required with a poster: describe what it shows`);
  }

  const { text, postscripts, transcript } = splitBody(body);
  for (const { date, text: note } of postscripts) {
    if (!isDay(date)) problems.push(`a postscript needs its date, e.g. <!-- postscript 2031-05-02 --> (got "${date}")`);
    else if (f.date && date < f.date) problems.push(`the postscript of ${date} is earlier than "date" (${f.date})`);
    if (!note) problems.push(`the postscript of ${date || "no date"} is empty`);
  }
  if (transcript && kind !== "episode") problems.push("only an episode can have a transcript");
  const experiment = kind === "experiment" && [f.method, f.observations, f.result, f.changed].some(Boolean);
  if (!text && kind !== "episode" && !experiment) problems.push(`the ${kinds[kind].one} has no body`);

  return problems.length ? { problems } : { fields: f, problems };
}

export const badSlug = (example = "on-simplicity") =>
  `the filename becomes the URL, so use lowercase letters, numbers, and single hyphens, e.g. "${example}.md"`;

/** content/now.md: the date it was true, then the text. */
export function validateNow(data: Record<string, unknown>, body: string): { fields?: { updated: string }; problems: string[] } {
  const problems = unknownFields(data, ["updated"]);
  const value = plain(data.updated);
  const read = missing(value) ? { problem: `"updated" is required, e.g. updated: "2026-11-24"` } : readers.day(value, "updated");
  if (read.problem) problems.push(read.problem);
  if (!body.trim()) problems.push("the page has no text");
  return problems.length ? { problems } : { fields: { updated: (read as { value: string }).value }, problems };
}

export { isSlug };
