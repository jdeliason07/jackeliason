import fs from "node:fs";
import path from "node:path";
import { openingOf, renderMarkdown } from "./markdown";
import { splitBody } from "./works/body";
import { fromFile, fromNowFile, parseFile } from "./works/file";
import { allKinds, hrefOf, isSlug, kinds, type Kind } from "./works/kinds";
import { byRelease, byTelling, crossCheck, linkWorks, type Links, type Work } from "./works/order";
import { badSlug } from "./works/rules";

/**
 * Content loading for every page. Each work is one Markdown file in content/<kind>/, and the
 * filename is its slug. Everything is checked when the site builds, and any problem fails the
 * build with a message naming the file and the field.
 *
 * Dates are kept as strings end to end, so ordering and display never depend on the server's
 * timezone.
 */

export type { Work } from "./works/order";

/** Tests point this at a folder of their own. Production always reads content/. */
const ROOT = (process.env.VERCEL_ENV !== "production" && process.env.CONTENT_DIR) || path.join(process.cwd(), "content");
const PUBLIC_DIR = path.join(process.cwd(), "public");

/** Drafts are listed and rendered, with a "Draft" label, only in `next dev`. */
export const showDrafts = process.env.NODE_ENV === "development";

const publicFile = (pathname: string) => path.join(/* turbopackIgnore: true */ PUBLIC_DIR, pathname);
const isPublicFile = (pathname: string) => Boolean(fs.statSync(publicFile(pathname), { throwIfNoEntry: false })?.isFile());

async function readImage(pathname: string): Promise<Uint8Array | null> {
  return isPublicFile(pathname) ? fs.readFileSync(publicFile(pathname)) : null;
}

type Library = { works: Work[]; links: Links };
let cache: Library | undefined;

/** Every published work. In `next dev`, drafts are included, and the disk is read every time. */
function library(): Library {
  return showDrafts ? load(true) : (cache ??= load(false));
}

function load(drafts: boolean): Library {
  const all: Work[] = [];
  const errors = new Map<string, string[]>();
  const note = (source: string, ...problems: string[]) => errors.set(source, [...(errors.get(source) ?? []), ...problems]);

  for (const kind of allKinds) {
    const folder = path.join(/* turbopackIgnore: true */ ROOT, kinds[kind].folder);
    if (!fs.existsSync(/* turbopackIgnore: true */ folder)) continue;
    const taken = new Map<string, string>();
    for (const file of fs.readdirSync(/* turbopackIgnore: true */ folder).filter((name) => name.toLowerCase().endsWith(".md")).sort()) {
      const source = `content/${kinds[kind].folder}/${file}`;
      const slug = file.slice(0, -".md".length);
      if (!isSlug(slug)) note(source, badSlug());
      const key = slug.toLowerCase();
      if (taken.has(key)) note(source, `duplicate slug "${key}": also used by ${taken.get(key)}`);
      else taken.set(key, source);

      const { fields, body, problems } = fromFile(kind, fs.readFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ folder, file), "utf8"), slug);
      if (!fields) {
        note(source, ...problems);
        continue;
      }
      // A draft may name files that aren't there yet; the build leaves drafts out.
      if (!fields.draft) {
        for (const key of ["poster", "captions"] as const) {
          const named = fields[key];
          if (named && !isPublicFile(named)) note(source, `"${key}" names ${named}, but there is no public${named}`);
        }
      }
      all.push({ ...fields, kind, slug, body, source });
    }
  }
  for (const { source, problem } of crossCheck(all)) note(source, problem);
  if (errors.size) throw contentError([...errors].map(([source, problems]) => report(source, problems)));

  const works = all.filter((work) => drafts || !work.draft).sort(byRelease);
  return { works, links: linkWorks(works) };
}

/** Published works of a kind: chapters and episodes as they're told, everything else newest first. */
export function getWorks(kind: Kind): Work[] {
  const works = library().works.filter((work) => work.kind === kind);
  return kind === "chapter" || kind === "episode" ? works.sort(byTelling) : works;
}

export const getWork = (kind: Kind, slug: string): Work | undefined => getWorks(kind).find((work) => work.slug === slug);

/** Everything published, newest release first. */
export const getReleases = (): Work[] => [...library().works];

export const getLinks = (): Links => library().links;

/** The last day anything about a work changed: its release, a revision, or a postscript. */
export function lastChanged(work: Work): string {
  return [work.date, work.updated ?? "", ...splitBody(work.body).postscripts.map((postscript) => postscript.date)].sort().at(-1)!;
}

export type Rendered = { html: string; postscripts: { date: string; html: string }[]; transcript: string };

/** A work's text as HTML. Pass baseUrl for absolute links (feeds). */
export async function renderWork(work: Work, baseUrl?: string): Promise<Rendered> {
  const { text, postscripts, transcript } = splitBody(work.body);
  const render = (markdown: string) =>
    renderMarkdown(markdown, { source: work.source, assetBase: hrefOf(work), baseUrl, readImage });
  return {
    html: text ? await render(text) : "",
    postscripts: await Promise.all(postscripts.map(async (note) => ({ date: note.date, html: await render(note.text) }))),
    transcript: transcript ? await render(transcript) : "",
  };
}

export type FullWork = Work & Rendered;

/** The opening of a work, for the homepage. */
export const opening = (work: Work, words?: number) => openingOf(splitBody(work.body).text, words);

/* ---------- Now ---------- */

export type Now = { updated: string; body: string };

/** content/now.md, or null until there is one. */
export function getNow(): Now | null {
  const file = path.join(/* turbopackIgnore: true */ ROOT, "now.md");
  if (!fs.existsSync(/* turbopackIgnore: true */ file)) return null;
  const { fields, body, problems } = fromNowFile(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8"));
  if (!fields) throw contentError([report("content/now.md", problems)]);
  return { updated: fields.updated, body };
}

export const renderNow = (now: Now) => renderMarkdown(now.body, { source: "content/now.md", readImage });

/* ---------- Library ---------- */

export type Shelved = { title: string; by: string; note?: string };
export type Shelves = { books: Shelved[]; music: Shelved[] };

/** content/library.md: books and music, each with an optional note. Empty until there is one. */
export function getLibrary(): Shelves {
  const source = "content/library.md";
  const file = path.join(/* turbopackIgnore: true */ ROOT, "library.md");
  if (!fs.existsSync(/* turbopackIgnore: true */ file)) return { books: [], music: [] };
  const { data, error } = parseFile(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8"));
  if (error) throw contentError([report(source, [error])]);

  const problems: string[] = [];
  for (const key of Object.keys(data)) if (key !== "books" && key !== "music") problems.push(`unknown field "${key}" (allowed: books, music)`);
  const shelf = (key: "books" | "music", maker: "author" | "artist"): Shelved[] => {
    const entries = data[key] ?? [];
    if (!Array.isArray(entries)) {
      problems.push(`"${key}" must be a list`);
      return [];
    }
    return entries.flatMap((entry: unknown, i) => {
      const { title, [maker]: by, note, ...rest } = (entry ?? {}) as Record<string, unknown>;
      const where = `${key}, entry ${i + 1}`;
      const text = (value: unknown) => typeof value === "string" && Boolean(value.trim());
      if (!text(title)) problems.push(`${where}: "title" is required, in quotes`);
      if (!text(by)) problems.push(`${where}: "${maker}" is required, in quotes`);
      if (note !== undefined && !text(note)) problems.push(`${where}: "note" must be text, in quotes`);
      for (const extra of Object.keys(rest)) problems.push(`${where}: unknown field "${extra}" (allowed: title, ${maker}, note)`);
      return text(title) && text(by) ? [{ title: title as string, by: by as string, ...(text(note) ? { note: note as string } : {}) }] : [];
    });
  };
  const shelves = { books: shelf("books", "author"), music: shelf("music", "artist") };
  if (problems.length) throw contentError([report(source, problems)]);
  return shelves;
}

/* ---------- What exists ---------- */

/** Which secondary pages have something on them. The rest stay out of the index and the sitemap. */
export function populated() {
  const shelves = getLibrary();
  return {
    chapters: getWorks("chapter").length > 0,
    episodes: getWorks("episode").length > 0,
    letters: getWorks("letter").length > 0,
    experiments: getWorks("experiment").length > 0,
    now: getNow() !== null,
    library: shelves.books.length + shelves.music.length > 0,
  };
}

function report(source: string, problems: string[]): string {
  return `${source}\n${problems.map((problem) => `  - ${problem}`).join("\n")}`;
}

function contentError(reports: string[]): Error {
  return new Error(`Invalid content. Fix the following and rebuild:\n\n${reports.join("\n\n")}\n`);
}
