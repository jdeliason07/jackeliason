import type { ReactNode } from "react";
import { getWorks } from "@/lib/content";
import { formatDate, readingMinutes } from "@/lib/format";
import { splitBody } from "@/lib/works/body";
import { hrefOf, kinds, type Kind } from "@/lib/works/kinds";
import type { Work } from "@/lib/works/order";
import { yearOf } from "@/lib/works/when";
import DraftLabel from "../DraftLabel";
import EditButton from "../EditButton";
import PageShell from "../PageShell";

/** One line of an archive: the title, then its date and length. */
export function WorkList({ works, heading: Heading = "h3" }: { works: Work[]; heading?: "h2" | "h3" }) {
  return (
    <ol className="work-list">
      {works.map((work) => (
        <li key={work.slug}>
          <Heading className="work-title">
            <a href={hrefOf(work)}>{work.title}</a>
          </Heading>
          <p className="meta">
            <time dateTime={work.date}>{formatDate(work.date)}</time>
            <span>{readingMinutes(splitBody(work.body).text)} min read</span>
            {work.draft && <DraftLabel />}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Everything of one kind, newest first, by year once there's more than one year of it. */
export default function ArchivePage({ kind, intro }: { kind: Kind; intro?: ReactNode }) {
  const works = getWorks(kind);
  const years = [...new Set(works.map((work) => yearOf(work.date)))];
  return (
    <PageShell back={{ href: "/", name: "Home" }}>
      <div className="leaf archive">
        <h1 className="memo-title">{kinds[kind].name}</h1>
        {intro && <p className="lede">{intro}</p>}
        {years.length > 1
          ? years.map((year) => (
              <section key={year} aria-labelledby={`year-${year}`}>
                <h2 className="archive-year" id={`year-${year}`}>
                  {year}
                </h2>
                <WorkList works={works.filter((work) => yearOf(work.date) === year)} />
              </section>
            ))
          : works.length > 0 && <WorkList works={works} heading="h2" />}
        {!works.length && <p className="lede">The first essay is on its way.</p>}
      </div>
      <EditButton kind={kind} />
    </PageShell>
  );
}
