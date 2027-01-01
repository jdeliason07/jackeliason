import { hrefOf, refOf, type Kind } from "@/lib/works/kinds";
import { linkLabel } from "@/lib/works/order";
import type { Fields } from "@/lib/works/rules";
import { formatDate } from "@/lib/format";
import Prose from "../Prose";

/** Small pieces shared by the page of every kind of work, and by the studio's preview of it. */

export type Linked = { kind: Kind; slug: string; title: string };

/** Links to the other side of the story, each by its real title. */
export function Related({ from, works }: { from: Kind; works: Linked[] }) {
  if (!works.length) return null;
  return (
    <ul className="related" aria-label="Connected to this">
      {works.map((work) => (
        <li key={refOf(work)}>
          <a href={hrefOf(work)} data-signal="Related work opened" data-signal-to={refOf(work)}>
            <span>{linkLabel(from, work.kind)}</span>
            <cite>{work.title}</cite>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Previous and next, in the order the series is told. */
export function Turns({ previous, next, contents }: { previous?: Linked; next?: Linked; contents: { href: string; name: string } }) {
  return (
    <nav className="turns" aria-label="Chapters and episodes nearby">
      {previous && (
        <a className="turn-previous" href={hrefOf(previous)} rel="prev">
          <span>Previous</span>
          <cite>{previous.title}</cite>
        </a>
      )}
      <a className="turn-contents" href={contents.href}>
        {contents.name}
      </a>
      {next && (
        <a className="turn-next" href={hrefOf(next)} rel="next">
          <span>Next</span>
          <cite>{next.title}</cite>
        </a>
      )}
    </nav>
  );
}

export function Postscripts({ notes }: { notes: { date: string; html: string }[] }) {
  return notes.map((note, i) => (
    <aside className="postscript" key={`${note.date}-${i}`} aria-label={`Postscript, ${formatDate(note.date)}`}>
      <p className="postscript-date">
        Postscript, <time dateTime={note.date}>{formatDate(note.date)}</time>
      </p>
      <Prose html={note.html} />
    </aside>
  ));
}

/** "Chapter 3", "Episode 2", "Season 2, episode 1". */
export function numberLabel(kind: Kind, fields: Partial<Fields>): string {
  if (fields.number === undefined) return "";
  if (kind === "chapter") return `Chapter ${fields.number}`;
  return fields.season ? `Season ${fields.season}, episode ${fields.number}` : `Episode ${fields.number}`;
}
