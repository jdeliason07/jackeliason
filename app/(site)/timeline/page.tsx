import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { numberLabel } from "@/components/works/parts";
import { getLinks, getWorks } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { hrefOf, refOf } from "@/lib/works/kinds";
import { lifeOrder, releaseOrder, type TimelineGroup } from "@/lib/works/order";
import { lifeLabel } from "@/lib/works/when";

export const metadata = pageMetadata({
  title: "Timeline",
  description: "Every chapter and episode, in the order it was lived or the order it was published.",
  path: "/timeline",
});

function Choices({ name, legend, options }: { name: string; legend: string; options: [value: string, label: string][] }) {
  return (
    <fieldset className="choices">
      <legend className="sr">{legend}</legend>
      {options.map(([value, label], i) => (
        <label key={value}>
          <input type="radio" name={name} value={value} defaultChecked={i === 0} /> <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Groups({ order, groups }: { order: "life" | "release"; groups: TimelineGroup[] }) {
  return (
    <div className={`years years-${order}`}>
      {groups.map((group) => (
        <section className="year" key={group.label} aria-labelledby={`${order}-${group.label}`}>
          <h2 id={`${order}-${group.label}`}>{group.label}</h2>
          <ol>
            {group.moments.map((moment) => (
              <li className="moment" key={refOf(moment.works[0])}>
                {moment.works.map((work) => (
                  <article className={`account is-${work.kind}`} key={refOf(work)}>
                    <p className="account-no">{numberLabel(work.kind, work)}</p>
                    <h3>
                      <a href={hrefOf(work)}>{work.title}</a>
                    </h3>
                    <p className="meta">
                      {lifeLabel(work) && <span>Happened: {lifeLabel(work)}</span>}
                      <span>
                        Published: <time dateTime={work.date}>{formatDate(work.date)}</time>
                      </span>
                    </p>
                  </article>
                ))}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/**
 * Chapters and episodes together, in the order they were lived or the order they were published.
 * Both lists are on the page, and the choices work without the script (site.css).
 */
export default function TimelinePage() {
  const works = [...getWorks("chapter"), ...getWorks("episode")];
  if (!works.length) redirect("/autobiography");
  return (
    <PageShell back={{ href: "/", name: "Home" }}>
      <div className="leaf timeline">
        <h1 className="memo-title">Timeline</h1>
        <div className="timeline-choices">
          <Choices name="show" legend="Show" options={[["all", "All"], ["chapter", "Chapters"], ["episode", "Episodes"]]} />
          <Choices name="order" legend="Order by" options={[["life", "When it happened"], ["release", "When it was published"]]} />
        </div>
        <Groups order="life" groups={lifeOrder(works, getLinks())} />
        <Groups order="release" groups={releaseOrder(works)} />
      </div>
    </PageShell>
  );
}
