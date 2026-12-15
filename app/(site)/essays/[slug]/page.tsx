import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DraftLabel from "@/components/DraftLabel";
import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import Prose from "@/components/Prose";
import ReadingProgress from "@/components/ReadingProgress";
import SubscribeForm from "@/components/SubscribeForm";
import { site } from "@/lib/config";
import { getEssay, getEssays, renderEssay } from "@/lib/content";
import { formatDate, readingMinutes } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";

/** Every essay is generated at build time; any other slug is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return getEssays().map((essay) => ({ slug: essay.slug }));
}

export async function generateMetadata({ params }: PageProps<"/essays/[slug]">): Promise<Metadata> {
  const essay = getEssay((await params).slug);
  if (!essay) return {};
  return pageMetadata({
    title: essay.title,
    description: essay.summary,
    path: `/essays/${essay.slug}`,
    article: { publishedTime: essay.date, modifiedTime: essay.updated },
  });
}

/** One essay: the date and length, the title, the summary set as a pull quote, then the text. */
export default async function EssayPage({ params }: PageProps<"/essays/[slug]">) {
  const essay = getEssay((await params).slug);
  if (!essay) notFound();
  const html = await renderEssay(essay);
  const url = `${site.url}/essays/${essay.slug}`;

  return (
    <PageShell back={{ href: "/essays", name: "Essays" }}>
      <ReadingProgress />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: essay.title,
          description: essay.summary,
          datePublished: essay.date,
          dateModified: essay.updated ?? essay.date,
          url,
          mainEntityOfPage: url,
          image: `${url}/opengraph-image`,
          author: { "@type": "Person", name: site.name, url: site.url },
        }}
      />
      <article className="page essay">
        <p className="marker">Essay</p>
        <div className="essay-col">
          <p className="meta">
            <time dateTime={essay.date}>{formatDate(essay.date)}</time>
            {essay.updated && (
              <>
                {" · Updated "}
                <time dateTime={essay.updated}>{formatDate(essay.updated)}</time>
              </>
            )}
            {` · ${readingMinutes(essay.body)} min`}
            {essay.draft && (
              <>
                {" "}
                <DraftLabel />
              </>
            )}
          </p>
          <h1 className="memo-title">{essay.title}</h1>
          <blockquote className="pull">{essay.summary}</blockquote>
          <Prose html={html} className="entry" />
          <SubscribeForm />
          <p className="out">
            <a href="/essays">Back to essays</a>
          </p>
        </div>
      </article>
      <EditButton slug={essay.slug} />
    </PageShell>
  );
}
