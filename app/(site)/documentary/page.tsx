import Image from "next/image";
import DraftLabel from "@/components/DraftLabel";
import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import { author } from "@/components/works/page";
import { numberLabel } from "@/components/works/parts";
import { PlayMark } from "@/components/works/Player";
import Resume from "@/components/works/Resume";
import { site } from "@/lib/config";
import { getWorks, type Work } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { hrefOf, kinds, refOf } from "@/lib/works/kinds";
import { newest } from "@/lib/works/order";

export const metadata = pageMetadata({ title: "Documentary", description: site.description, path: "/documentary" });

/** Before the first episode: one photograph and a line. Nothing to press that isn't there. */
function Opening() {
  const { photo, line } = site.documentary.opening;
  const alt = site.about.timeline.flatMap((chapter) => chapter.photos).find((each) => each.src === photo)?.alt ?? "";
  return (
    <div className="film-opening">
      <div className="film-frame">
        <Image src={photo} alt={alt} fill preload sizes="100vw" />
      </div>
      <header>
        <h1>Documentary</h1>
        <p>{line}</p>
        <p className="starts">
          <a href="/autobiography">Autobiography</a>
          <a href="/trajectory">Trajectory</a>
        </p>
      </header>
    </div>
  );
}

function Episodes({ episodes }: { episodes: Work[] }) {
  const seasons = [...new Set(episodes.map((episode) => episode.season))];
  return seasons.map((season) => (
    <section className="reel" key={season ?? 0} aria-label={season ? `Season ${season}` : "Episodes"}>
      {season && <h2 className="reel-season">Season {season}</h2>}
      <ol>
        {episodes
          .filter((episode) => episode.season === season)
          .map((episode) => (
            <li key={episode.slug}>
              <a href={hrefOf(episode)}>
                <span className="reel-still">
                  {episode.poster ? (
                    <Image src={episode.poster} alt="" fill sizes="(min-width: 900px) 24rem, 100vw" />
                  ) : (
                    <span className="still-title" aria-hidden="true">
                      {episode.number}
                    </span>
                  )}
                </span>
                <span className="reel-words">
                  <span className="episode-no">
                    Episode {episode.number}
                    {episode.runtime && <span>{episode.runtime}</span>}
                    {episode.draft && <DraftLabel />}
                  </span>
                  <span className="reel-title">{episode.title}</span>
                  <span className="reel-synopsis">{episode.summary}</span>
                  <time className="meta" dateTime={episode.date}>
                    {formatDate(episode.date)}
                  </time>
                </span>
              </a>
            </li>
          ))}
      </ol>
    </section>
  ));
}

/** The film's cover: the latest episode's still, then every episode in the order it's told. */
export default function DocumentaryPage() {
  const episodes = getWorks("episode");
  const first = episodes[0];
  const latest = newest(episodes);

  return (
    <PageShell film back={{ href: "/", name: "Home" }}>
      {latest ? (
        <>
          <JsonLd data={{ "@context": "https://schema.org", "@type": "CreativeWorkSeries", name: kinds.episode.name, author, url: `${site.url}/documentary` }} />
          <div className="film-cover">
            <h1>Documentary</h1>
            <a className="film-latest" href={hrefOf(latest)}>
              {latest.poster && <Image src={latest.poster} alt={latest.posterAlt ?? ""} fill preload sizes="(min-width: 1400px) 1300px, 100vw" />}
              <span className="film-latest-words">
                <PlayMark />
                <span>
                  <span className="episode-no">Latest: {numberLabel("episode", latest).toLowerCase()}</span>
                  <span className="reel-title">{latest.title}</span>
                </span>
              </span>
            </a>
            <div className="film-starts">
              <p className="starts">
                <a href={hrefOf(first)}>Start at episode {first.number}</a>
                <a href="/timeline">Timeline</a>
                <a href="/autobiography">Autobiography</a>
              </p>
              <Resume listed={episodes.map((episode) => ({ ref: refOf(episode), title: episode.title, href: hrefOf(episode) }))} />
            </div>
          </div>
          <Episodes episodes={episodes} />
        </>
      ) : (
        <Opening />
      )}
      <EditButton kind="episode" />
    </PageShell>
  );
}
