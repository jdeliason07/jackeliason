import { hrefOf, kinds, refOf, type Kind, type Ref } from "./kinds";
import type { Fields } from "./rules";
import { compareWhen, yearOf } from "./when";

/**
 * Three orders, kept apart:
 *   the telling    a chapter's or episode's number (or "order"), for contents, previous, and next
 *   the release    "date", for what's latest
 *   the life       "happened", for the timeline
 * and the links between works, which are written once and read both ways. Pure functions only.
 */

export type Work = Fields & { kind: Kind; slug: string; body: string; source: string };

const bySlug = (a: Work, b: Work) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

/** Where a chapter or episode falls in the telling. Seasons come in turn. */
const place = (work: Work) => work.order ?? work.number ?? 0;
export const byTelling = (a: Work, b: Work) => (a.season ?? 0) - (b.season ?? 0) || place(a) - place(b) || bySlug(a, b);

/** Newest release first; on the same day, the later one in the telling, then by URL. */
export const byRelease = (a: Work, b: Work) =>
  a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.kind === b.kind ? place(b) - place(a) || bySlug(a, b) : bySlug(a, b);

export const newest = (works: Work[]): Work | undefined => [...works].sort(byRelease)[0];

export function neighbours(works: Work[], work: Work): { previous?: Work; next?: Work } {
  const told = [...works].sort(byTelling);
  const at = told.findIndex((each) => each.slug === work.slug);
  return at < 0 ? {} : { previous: told[at - 1], next: told[at + 1] };
}

/* ---------- Links ---------- */

export type Links = {
  /** Every work linked to this one, by either side, in release order, newest last. */
  related(work: { kind: Kind; slug: string }): Work[];
  /** The other accounts of the same moment. */
  moment(work: { kind: Kind; slug: string }): Work[];
};

/** Only works in `works` ever appear, so a link to a draft stays hidden until the draft is published. */
export function linkWorks(works: Work[]): Links {
  const byRef = new Map(works.map((work) => [refOf(work), work]));
  const links = new Map<Ref, Set<Ref>>(works.map((work) => [refOf(work), new Set<Ref>()]));
  const leader = new Map<Ref, Ref>(works.map((work) => [refOf(work), refOf(work)]));
  const lead = (ref: Ref): Ref => {
    const up = leader.get(ref)!;
    if (up === ref) return ref;
    const top = lead(up);
    leader.set(ref, top);
    return top;
  };
  for (const work of works) {
    const from = refOf(work);
    for (const to of [...work.related, ...work.sameMoment]) {
      if (to === from || !byRef.has(to)) continue;
      links.get(from)!.add(to);
      links.get(to)!.add(from);
    }
    for (const to of work.sameMoment) if (byRef.has(to)) leader.set(lead(from), lead(to));
  }
  const pick = (refs: Iterable<Ref>) => [...refs].map((ref) => byRef.get(ref)!).sort(byRelease).reverse();
  return {
    related: (work) => pick(links.get(refOf(work)) ?? []),
    moment: (work) => {
      const ref = refOf(work);
      if (!byRef.has(ref)) return [];
      return pick([...byRef.keys()].filter((other) => other !== ref && lead(other) === lead(ref)));
    },
  };
}

/** How a link reads from one work to another. */
export function linkLabel(from: Kind, to: Kind): string {
  if (to === "episode") return "Watch this part of my life";
  if (to === "chapter") return from === "episode" ? "Read what I was thinking" : "Read the chapter";
  return `Read the ${kinds[to].one}`;
}

/* ---------- The timeline ---------- */

export type Moment = { works: Work[]; when?: string };
export type TimelineGroup = { label: string; moments: Moment[] };

/** Accounts of the same moment stay together. */
export function gather(works: Work[], links: Links): Work[][] {
  const seen = new Set<Ref>();
  const here = new Set(works.map(refOf));
  const out: Work[][] = [];
  for (const work of works) {
    if (seen.has(refOf(work))) continue;
    const group = [work, ...links.moment(work).filter((other) => here.has(refOf(other)))];
    for (const each of group) seen.add(refOf(each));
    out.push(group.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : bySlug(a, b))));
  }
  return out;
}

/** In the order it was lived, by year. What has no date goes last, in a group that says so. */
export function lifeOrder(works: Work[], links: Links): TimelineGroup[] {
  const moments = gather(works, links).map((group): Moment => ({
    works: group,
    when: group.map((work) => work.happened).filter((when): when is string => Boolean(when)).sort(compareWhen)[0],
  }));
  const dated = moments.filter((moment) => moment.when).sort((a, b) => compareWhen(a.when!, b.when!) || byTelling(a.works[0], b.works[0]));
  return [...groupBy(dated, (moment) => yearOf(moment.when!)), ...groupBy(moments.filter((moment) => !moment.when), () => "Undated")];
}

/** In the order it was published, by year. Every release stands on its own. */
export function releaseOrder(works: Work[]): TimelineGroup[] {
  const moments = [...works].sort(byRelease).reverse().map((work): Moment => ({ works: [work], when: work.date }));
  return groupBy(moments, (moment) => yearOf(moment.when!));
}

function groupBy(moments: Moment[], label: (moment: Moment) => string): TimelineGroup[] {
  const groups = new Map<string, Moment[]>();
  for (const moment of moments) groups.set(label(moment), [...(groups.get(label(moment)) ?? []), moment]);
  return [...groups].map(([name, list]) => ({ label: name, moments: list }));
}

/* ---------- Checks across works ---------- */

/** Problems no single file can see: numbers used twice, and links that lead nowhere. */
export function crossCheck(works: Work[]): { source: string; problem: string }[] {
  const found: { source: string; problem: string }[] = [];
  const refs = new Set(works.map(refOf));
  const numbers = new Map<string, Work>();
  for (const work of works) {
    for (const key of ["related", "sameMoment"] as const) {
      for (const ref of work[key]) {
        if (!refs.has(ref)) found.push({ source: work.source, problem: `"${key}" links to "${ref}", but nothing is published or drafted at that address` });
      }
    }
    if (work.number === undefined) continue;
    const key = `${work.kind} ${work.season ?? 0} ${work.number}`;
    const taken = numbers.get(key);
    if (taken) {
      const which = `${work.kind} ${work.number}${work.season ? ` of season ${work.season}` : ""}`;
      found.push({ source: work.source, problem: `"number" is taken: ${which} is already ${taken.source}` });
    } else numbers.set(key, work);
  }
  return found;
}

export { hrefOf };
