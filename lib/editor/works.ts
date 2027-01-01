import { joinBody, splitBody, type Parts } from "@/lib/works/body";
import { fromFile, fromNowFile, parseFile, toFile, toNowFile } from "@/lib/works/file";
import { fileOf, isKind, isSlug, kinds, parseRef, type Kind } from "@/lib/works/kinds";
import { fieldsOf, type Fields, validateNow, validateWork } from "@/lib/works/rules";

/**
 * What the studio sends and what becomes of it, apart from the network: reading the request,
 * keeping what the form didn't mention, and writing the file. Pure, so it's tested directly.
 */

export type Format = Kind | "now";

export type Place = { format: Format; slug: string; file: string; name: string };

/** Where a request points, or null. Only ever a file the studio is allowed to write. */
export function placeOf(format: string, slug: string): Place | null {
  if (format === "now") return slug === "now" ? { format, slug, file: "content/now.md", name: "Now" } : null;
  return isKind(format) && isSlug(slug) ? { format, slug, file: fileOf(format, slug), name: kinds[format].one } : null;
}

export type Opened = { fields: Record<string, unknown>; problems: string[] } & Parts;

/** A file, taken apart for the form. */
export function open(place: Place, text: string): Opened {
  if (place.format === "now") {
    const { body, problems, fields } = fromNowFile(text);
    return { fields: fields ?? {}, problems, text: body.trim(), postscripts: [], transcript: "" };
  }
  const { data, body } = parseFile(text);
  const { fields, problems } = fromFile(place.format, text, place.slug);
  return { fields: fields ?? data, problems, ...splitBody(body) };
}

export type Input = { sha?: string; fields: Record<string, unknown> } & Parts;

/** The request, if it's whole. A cut-off or partial one is refused rather than guessed at. */
export function readInput(value: unknown): Input | null {
  if (!value || typeof value !== "object") return null;
  const { sha, fields, text, postscripts, transcript } = value as Record<string, unknown>;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) return null;
  if (typeof text !== "string" || typeof transcript !== "string" || !Array.isArray(postscripts)) return null;
  if (!postscripts.every((note) => note && typeof note.date === "string" && typeof note.text === "string")) return null;
  if (sha !== undefined && typeof sha !== "string") return null;
  return { sha: sha || undefined, fields: fields as Record<string, unknown>, text, postscripts, transcript };
}

/**
 * The file to save. Fields the request doesn't mention keep the value they have in the published
 * file; a field sent empty is cleared. The result is read back and checked before it's used.
 */
export function compose(place: Place, input: Input, published: string | null): { text?: string; fields?: Fields; problems: string[] } {
  const body = joinBody(input);
  if (place.format === "now") {
    const { fields, problems } = validateNow(input.fields, body);
    if (!fields) return { problems };
    const text = toNowFile(fields.updated, body);
    return fromNowFile(text).fields ? { text, problems } : { problems: ["that couldn't be written safely"] };
  }
  const known = Object.keys(fieldsOf[place.format]);
  const before = published ? parseFile(published).data : {};
  const data: Record<string, unknown> = {};
  for (const key of known) {
    const value = key in input.fields ? input.fields[key] : before[key];
    if (value !== undefined && value !== null && value !== "") data[key] = value;
  }
  for (const key of Object.keys(input.fields)) if (!known.includes(key)) data[key] = input.fields[key]; // reported as unknown
  delete data.draft; // publishing is publishing
  const { fields, problems } = validateWork(place.format, data, body, place.slug);
  if (!fields) return { problems };
  const text = toFile(place.format, fields, body);
  const back = fromFile(place.format, text, place.slug);
  if (!back.fields || JSON.stringify(back.fields) !== JSON.stringify(fields)) return { problems: ["that couldn't be written safely"] };
  return { text, fields, problems };
}

/** The files a work leans on: works it links to, and its still and captions. */
export function leansOn(fields: Fields): { works: { ref: string; file: string }[]; files: string[] } {
  const refs = [...new Set([...fields.related, ...fields.sameMoment])];
  return {
    works: refs.map((ref) => {
      const { kind, slug } = parseRef(ref)!;
      return { ref, file: fileOf(kind, slug) };
    }),
    files: [fields.poster, fields.captions].filter((file): file is string => Boolean(file)).map((file) => `public${file}`),
  };
}

const IMAGE_PATH = /^\/(autobiography|documentary|essays|letters|experiments|now)\/([a-z0-9-]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.jpg$/;

/** A photo the studio may add: a jpg, in a work's own folder. */
export function photoFile(path: unknown): string | null {
  const match = typeof path === "string" ? IMAGE_PATH.exec(path) : null;
  return match && isSlug(match[2]) ? `public${path}` : null;
}

export const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
