/**
 * The kinds of work this site publishes, and where each one lives. Safe to import anywhere,
 * including the browser.
 */

export type Kind = "chapter" | "episode" | "essay" | "letter" | "experiment";

export type KindInfo = {
  /** The folder under content/ that holds one Markdown file per work. */
  folder: string;
  /** The page that lists them; each work lives at `${path}/${slug}`. */
  path: string;
  one: string;
  many: string;
  /** The name of the series or list, as it appears in the index and above each work. */
  name: string;
};

export const kinds: Record<Kind, KindInfo> = {
  chapter: { folder: "chapters", path: "/autobiography", one: "chapter", many: "chapters", name: "Autobiography" },
  episode: { folder: "episodes", path: "/documentary", one: "episode", many: "episodes", name: "Documentary" },
  essay: { folder: "essays", path: "/essays", one: "essay", many: "essays", name: "Essays" },
  letter: { folder: "letters", path: "/letters", one: "annual letter", many: "annual letters", name: "Annual letters" },
  experiment: { folder: "experiments", path: "/experiments", one: "experiment", many: "experiments", name: "Experiments" },
};

export const allKinds = Object.keys(kinds) as Kind[];

export const isKind = (value: unknown): value is Kind => typeof value === "string" && Object.hasOwn(kinds, value);

/** A link between works, as written in frontmatter: "episode/first-light". */
export type Ref = `${Kind}/${string}`;

export const refOf = (work: { kind: Kind; slug: string }): Ref => `${work.kind}/${work.slug}`;

export function parseRef(ref: string): { kind: Kind; slug: string } | null {
  const [kind, slug, ...rest] = ref.split("/");
  return isKind(kind) && slug && isSlug(slug) && !rest.length ? { kind, slug } : null;
}

/** A work's address, which never changes once it's published. */
export const hrefOf = (work: { kind: Kind; slug: string }) => `${kinds[work.kind].path}/${work.slug}`;

/** The Markdown file behind a work, from the root of the repository. */
export const fileOf = (kind: Kind, slug: string) => `content/${kinds[kind].folder}/${slug}.md`;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lowercase letters, numbers, and single hyphens: the filename, and so the URL. */
export function isSlug(value: string): boolean {
  return value.length <= 100 && SLUG.test(value);
}

/** "On Simplicity" → "on-simplicity". */
export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}
