import type { Metadata } from "next";
import DraftLabel from "@/components/DraftLabel";
import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import ShareButton from "@/components/ShareButton";
import SubscribeForm from "@/components/SubscribeForm";
import Bookmark from "@/components/works/Bookmark";
import ChapterView from "@/components/works/ChapterView";
import { articleData, slugsOf, workMetadata, workOr404 } from "@/components/works/page";
import { Turns } from "@/components/works/parts";
import { getLinks, getWorks, renderWork } from "@/lib/content";
import { readingMinutes } from "@/lib/format";
import { splitBody } from "@/lib/works/body";
import { hrefOf, kinds, refOf } from "@/lib/works/kinds";
import { neighbours } from "@/lib/works/order";

/** Every chapter is generated at build time; any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("chapter");

export async function generateMetadata({ params }: PageProps<"/autobiography/[slug]">): Promise<Metadata> {
  return workMetadata("chapter", (await params).slug);
}

export default async function ChapterPage({ params }: PageProps<"/autobiography/[slug]">) {
  const chapter = workOr404("chapter", (await params).slug);
  const rendered = await renderWork(chapter);
  return (
    <PageShell back={{ href: kinds.chapter.path, name: kinds.chapter.name }}>
      <JsonLd data={articleData(chapter)} />
      <ChapterView
        work={chapter}
        html={rendered.html}
        postscripts={rendered.postscripts}
        minutes={readingMinutes(splitBody(chapter.body).text)}
        related={getLinks().related(chapter)}
        label={chapter.draft && <DraftLabel />}
        bookmark={<Bookmark refName={refOf(chapter)} title={chapter.title} />}
        end={
          <>
            <Turns {...neighbours(getWorks("chapter"), chapter)} contents={{ href: kinds.chapter.path, name: "Contents" }} />
            <p className="leaf-actions">
              <ShareButton path={hrefOf(chapter)} title={chapter.title} />
            </p>
            <SubscribeForm id="subscribe-leaf" />
          </>
        }
      />
      <EditButton kind="chapter" slug={chapter.slug} />
    </PageShell>
  );
}
