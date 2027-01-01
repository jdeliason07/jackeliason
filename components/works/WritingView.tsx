import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import type { Kind } from "@/lib/works/kinds";
import type { Fields } from "@/lib/works/rules";
import Prose from "../Prose";
import { Postscripts, Related, type Linked } from "./parts";

/** An essay, an annual letter, or an experiment, on its own sheet. The studio's preview is this same page. */
export default function WritingView({
  kind,
  work,
  html,
  postscripts,
  minutes,
  related,
  label,
  end,
}: {
  kind: Kind;
  work: Partial<Fields>;
  html: string;
  postscripts: { date: string; html: string }[];
  minutes: number;
  related: Linked[];
  label?: ReactNode;
  end?: ReactNode;
}) {
  const findings = [
    ["What I did", work.method],
    ["What I noticed", work.observations],
    ["What happened", work.result],
    ["What changed", work.changed],
  ].filter(([, text]) => text);
  return (
    <article className="leaf essay">
      <div className="essay-col">
        <p className="meta">
          {kind === "letter" && work.year && <span>{work.year}</span>}
          {work.date && <time dateTime={work.date}>{formatDate(work.date)}</time>}
          {work.updated && (
            <span>
              Updated <time dateTime={work.updated}>{formatDate(work.updated)}</time>
            </span>
          )}
          <span>{minutes} min read</span>
          {label}
        </p>
        <h1 className="memo-title">{work.title}</h1>
        <blockquote className="pull">{work.summary}</blockquote>
        {findings.length > 0 && (
          <dl className="findings">
            {findings.map(([term, text]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        )}
        {html && <Prose html={html} />}
        <Postscripts notes={postscripts} />
        <Related from={kind} works={related} />
        {end}
      </div>
    </article>
  );
}
