import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DraftLabel from "@/components/DraftLabel";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import ShareButton from "@/components/ShareButton";
import EditButton from "@/components/EditButton";
import SubscribeForm from "@/components/SubscribeForm";
import WritingView from "./WritingView";
import { site } from "@/lib/config";
import { getLinks, getWork, getWorks, lastChanged, renderWork, type Work } from "@/lib/content";
import { readingMinutes } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { splitBody } from "@/lib/works/body";
import { hrefOf, kinds, type Kind } from "@/lib/works/kinds";

/** What the page of every kind of work has in common. */

export const slugsOf = (kind: Kind) => getWorks(kind).map((work) => ({ slug: work.slug }));

export function workOr404(kind: Kind, slug: string): Work {
  return getWork(kind, slug) ?? notFound();
}

export function workMetadata(kind: Kind, slug: string): Metadata {
  const work = getWork(kind, slug);
  if (!work) return {};
  return pageMetadata({
    title: work.title,
    description: work.summary,
    path: hrefOf(work),
    article: { publishedTime: work.date, modifiedTime: lastChanged(work) === work.date ? undefined : lastChanged(work) },
  });
}

export const author = { "@type": "Person", name: site.name, url: site.url };

/** Structured data for anything written. */
export function articleData(work: Work) {
  const url = `${site.url}${hrefOf(work)}`;
  return {
    "@context": "https://schema.org",
    "@type": work.kind === "chapter" ? "Chapter" : "Article",
    ...(work.kind === "chapter"
      ? { name: work.title, position: work.number, isPartOf: { "@type": "Book", name: kinds.chapter.name, author, url: `${site.url}${kinds.chapter.path}` } }
      : { headline: work.title }),
    description: work.summary,
    datePublished: work.date,
    dateModified: lastChanged(work),
    url,
    mainEntityOfPage: url,
    image: `${url}/opengraph-image`,
    author,
  };
}

/** Essays, annual letters, and experiments. */
export async function WritingPage({ kind, slug }: { kind: "essay" | "letter" | "experiment"; slug: string }) {
  const work = workOr404(kind, slug);
  const rendered = await renderWork(work);
  return (
    <PageShell back={{ href: kinds[kind].path, name: kinds[kind].name }}>
      <JsonLd data={articleData(work)} />
      <WritingView
        kind={kind}
        work={work}
        html={rendered.html}
        postscripts={rendered.postscripts}
        minutes={readingMinutes(splitBody(work.body).text)}
        related={getLinks().related(work)}
        label={work.draft && <DraftLabel />}
        end={
          <>
            <p className="leaf-actions">
              <a href={kinds[kind].path}>All {kinds[kind].many}</a>
              <ShareButton path={hrefOf(work)} title={work.title} />
            </p>
            <SubscribeForm id="subscribe-leaf" />
          </>
        }
      />
      <EditButton kind={kind} slug={work.slug} />
    </PageShell>
  );
}
