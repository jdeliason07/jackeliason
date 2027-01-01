import JsonLd from "@/components/JsonLd";
import EditButton from "@/components/EditButton";
import DraftLabel from "@/components/DraftLabel";
import PageShell from "@/components/PageShell";
import AboutTimeline from "@/components/stage/AboutTimeline";
import { author } from "@/components/works/page";
import Resume from "@/components/works/Resume";
import { site } from "@/lib/config";
import { getWorks, type Work } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { hrefOf, kinds, refOf } from "@/lib/works/kinds";
import { newest } from "@/lib/works/order";
import { lifeLabel } from "@/lib/works/when";

export const metadata = pageMetadata({ title: "Autobiography", description: site.description, path: "/autobiography" });

function Contents({ chapters }: { chapters: Work[] }) {
  // Chapters stay in the order they're told; a part begins wherever its name changes.
  const parts: { name?: string; chapters: Work[] }[] = [];
  for (const chapter of chapters) {
    if (!parts.length || parts.at(-1)!.name !== chapter.part) parts.push({ name: chapter.part, chapters: [] });
    parts.at(-1)!.chapters.push(chapter);
  }
  return parts.map((part, i) => (
    <section key={`${part.name}-${i}`} aria-label={part.name ?? "Chapters"}>
      {part.name && <h2 className="contents-part">{part.name}</h2>}
      <ol className="contents">
        {part.chapters.map((chapter) => {
          const where = [lifeLabel(chapter), chapter.place].filter(Boolean);
          return (
            <li key={chapter.slug}>
              <a href={hrefOf(chapter)}>
                <span className="contents-no">{chapter.number}</span>
                <span className="contents-title">
                  {chapter.title} {chapter.draft && <DraftLabel />}
                </span>
                {where.length > 0 && <span className="contents-where">{where.join(", ")}</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  ));
}

/** The opening pages of a book in progress: its title, then the contents, in the order it's told. */
export default function AutobiographyPage() {
  const chapters = getWorks("chapter");
  const first = chapters[0];
  const latest = newest(chapters);

  return (
    <PageShell back={{ href: "/", name: "Home" }}>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Book", name: kinds.chapter.name, author, url: `${site.url}/autobiography` }} />
      <div className="leaf book">
        <header className="title-page">
          <h1>Autobiography</h1>
          <p className="title-by">{site.name}</p>
          {first && latest && (
            <p className="starts">
              <a href={hrefOf(first)}>Start at the beginning</a>
              {latest.slug !== first.slug && <a href={hrefOf(latest)}>Latest chapter</a>}
            </p>
          )}
          <Resume listed={chapters.map((chapter) => ({ ref: refOf(chapter), title: chapter.title, href: hrefOf(chapter) }))} />
        </header>
        {first ? (
          <>
            <Contents chapters={chapters} />
            <p className="leaf-actions">
              <a href="/timeline">Timeline</a>
              <a href="/documentary">Documentary</a>
            </p>
          </>
        ) : (
          <>
            <AboutTimeline chapters={site.about.timeline} numbered={false} />
            <p className="leaf-actions">
              <a href="/essays">Essays</a>
              <a href="/documentary">Documentary</a>
            </p>
          </>
        )}
      </div>
      <EditButton kind="chapter" />
    </PageShell>
  );
}
