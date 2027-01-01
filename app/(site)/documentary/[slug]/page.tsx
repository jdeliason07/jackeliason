import type { Metadata } from "next";
import DraftLabel from "@/components/DraftLabel";
import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import ShareButton from "@/components/ShareButton";
import SubscribeForm from "@/components/SubscribeForm";
import EpisodeView from "@/components/works/EpisodeView";
import { author, slugsOf, workMetadata, workOr404 } from "@/components/works/page";
import { Turns } from "@/components/works/parts";
import { site } from "@/lib/config";
import { getLinks, getWorks, renderWork, type Work } from "@/lib/content";
import { hrefOf, kinds, refOf } from "@/lib/works/kinds";
import { isoDuration, runtimeSeconds, youtubeEmbed } from "@/lib/works/media";
import { neighbours } from "@/lib/works/order";

/** Every episode is generated at build time; any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("episode");

export async function generateMetadata({ params }: PageProps<"/documentary/[slug]">): Promise<Metadata> {
  return workMetadata("episode", (await params).slug);
}

/** Search engines need a still and a date to list a video, so without a still there's nothing to claim. */
function videoData(episode: Work) {
  const url = `${site.url}${hrefOf(episode)}`;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: episode.title,
    description: episode.summary,
    uploadDate: episode.date,
    thumbnailUrl: `${site.url}${episode.poster}`,
    ...(episode.runtime && { duration: isoDuration(runtimeSeconds(episode.runtime)!) }),
    ...(episode.youtube ? { embedUrl: youtubeEmbed(episode.youtube).split("?")[0] } : { contentUrl: episode.video }),
    url,
    author,
  };
}

export default async function EpisodePage({ params }: PageProps<"/documentary/[slug]">) {
  const episode = workOr404("episode", (await params).slug);
  const rendered = await renderWork(episode);
  return (
    <PageShell film back={{ href: kinds.episode.path, name: kinds.episode.name }}>
      {episode.poster && <JsonLd data={videoData(episode)} />}
      <EpisodeView
        work={episode}
        refName={refOf(episode)}
        html={rendered.html}
        postscripts={rendered.postscripts}
        transcript={rendered.transcript}
        related={getLinks().related(episode)}
        label={episode.draft && <DraftLabel />}
        end={
          <>
            <Turns {...neighbours(getWorks("episode"), episode)} contents={{ href: kinds.episode.path, name: "All episodes" }} />
            <p className="leaf-actions">
              <ShareButton path={hrefOf(episode)} title={episode.title} />
            </p>
            <SubscribeForm id="subscribe-leaf" />
          </>
        }
      />
      <EditButton kind="episode" slug={episode.slug} />
    </PageShell>
  );
}
