import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import type { Fields } from "@/lib/works/rules";
import { lifeLabel } from "@/lib/works/when";
import Prose from "../Prose";
import { numberLabel, Postscripts, Related, type Linked } from "./parts";

/** A chapter on its page of the book. The studio's preview is this same page. */
export default function ChapterView({
  work,
  html,
  postscripts,
  minutes,
  related,
  label,
  bookmark,
  end,
}: {
  work: Partial<Fields>;
  html: string;
  postscripts: { date: string; html: string }[];
  minutes: number;
  related: Linked[];
  label?: ReactNode;
  bookmark?: ReactNode;
  end?: ReactNode;
}) {
  const when = lifeLabel(work);
  return (
    <article className="leaf chapter">
      <header className="chapter-head">
        <p className="chapter-no">
          {numberLabel("chapter", work)}
          {work.part && <span>{work.part}</span>}
          {label}
        </p>
        <h1>{work.title}</h1>
        {(when || work.place) && (
          <p className="chapter-when">
            {when && <span>{when}</span>}
            {work.place && <span>{work.place}</span>}
          </p>
        )}
        <p className="meta">
          {work.written && (
            <span>
              Written <time dateTime={work.written}>{formatDate(work.written)}</time>
            </span>
          )}
          {work.date && (
            <span>
              Published <time dateTime={work.date}>{formatDate(work.date)}</time>
            </span>
          )}
          {work.updated && (
            <span>
              Updated <time dateTime={work.updated}>{formatDate(work.updated)}</time>
            </span>
          )}
          <span>{minutes} min read</span>
        </p>
        {bookmark}
      </header>
      <Prose html={html} />
      <Postscripts notes={postscripts} />
      <Related from="chapter" works={related} />
      {end}
    </article>
  );
}
