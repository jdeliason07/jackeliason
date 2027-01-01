import Image from "next/image";
import { site } from "@/lib/config";
import { getLinks, getWorks, opening, type Work } from "@/lib/content";
import { formatDate, readingMinutes } from "@/lib/format";
import { wanderings } from "@/lib/index-entries";
import { splitBody } from "@/lib/works/body";
import { hrefOf } from "@/lib/works/kinds";
import { linkLabel, newest } from "@/lib/works/order";
import { lifeLabel } from "@/lib/works/when";
import Cover from "../cover/Cover";
import DraftLabel from "../DraftLabel";
import Follow from "../Follow";
import WhereNext from "../WhereNext";
import { WorkList } from "../works/ArchivePage";
import { numberLabel } from "../works/parts";
import { PlayMark } from "../works/Player";

/**
 * The latest chapter and the latest episode, as one composition: an excerpt on paper and a still
 * from the film. With only one of them it stands alone, and with neither this isn't here. When
 * both tell the same part of the story, each is labelled by its side of it.
 */
function Latest() {
  const chapter = newest(getWorks("chapter"));
  const episode = newest(getWorks("episode"));
  if (!chapter && !episode) return null;
  const paired = Boolean(chapter && episode && getLinks().related(chapter).some((work) => work.kind === "episode" && work.slug === episode.slug));
  return (
    <section className={`latest${chapter && episode ? " is-both" : ""}${paired ? " is-paired" : ""}`} aria-label="Latest chapter and episode">
      {chapter && <LatestChapter chapter={chapter} label={paired ? linkLabel("episode", "chapter") : "Latest chapter"} />}
      {episode && <LatestEpisode episode={episode} label={paired ? linkLabel("chapter", "episode") : "Latest episode"} />}
    </section>
  );
}

function LatestChapter({ chapter, label }: { chapter: Work; label: string }) {
  const when = [lifeLabel(chapter), chapter.place].filter(Boolean).join(", ");
  return (
    <article className="sheet latest-chapter">
      <p className="latest-label">
        {label} {chapter.draft && <DraftLabel />}
      </p>
      <h2>
        <a href={hrefOf(chapter)}>{chapter.title}</a>
      </h2>
      <p className="chapter-when">
        <span>{numberLabel("chapter", chapter)}</span>
        {when && <span>{when}</span>}
      </p>
      <div className="entry">
        {opening(chapter).map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}

function LatestEpisode({ episode, label }: { episode: Work; label: string }) {
  return (
    <article className="latest-episode">
      <a href={hrefOf(episode)}>
        <span className="latest-still">
          {episode.poster && <Image src={episode.poster} alt={episode.posterAlt ?? ""} fill sizes="(min-width: 900px) 46vw, 100vw" />}
          <PlayMark />
        </span>
        <span className="latest-words">
          <span className="latest-label">
            {label} {episode.draft && <DraftLabel />}
          </span>
          <span className="latest-title" role="heading" aria-level={2}>
            {episode.title}
          </span>
          <span className="meta">
            {numberLabel("episode", episode)}
            {episode.runtime && <span>{episode.runtime}</span>}
          </span>
        </span>
      </a>
    </article>
  );
}

/** The opening of the latest essay on its own sheet, then the rest as a list. */
function Essays() {
  const [latest, ...older] = getWorks("essay");
  if (!latest) return null;
  const shown = older.slice(0, 8);
  return (
    <section className="ledger" aria-labelledby="ledger-heading">
      <h2 className="ledger-heading" id="ledger-heading">
        <a href="/essays">Essays</a>
      </h2>
      <article className="sheet essay" aria-labelledby="latest-essay">
        <div className="essay-col">
          <p className="meta">
            <time dateTime={latest.date}>{formatDate(latest.date)}</time>
            <span>{readingMinutes(splitBody(latest.body).text)} min read</span>
            {latest.draft && <DraftLabel />}
          </p>
          <h3 className="memo-title" id="latest-essay">
            <a href={hrefOf(latest)}>{latest.title}</a>
          </h3>
          <blockquote className="pull">{latest.summary}</blockquote>
          <div className="entry">
            {opening(latest).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
          <p className="leaf-actions">
            <a href={hrefOf(latest)}>
              Keep reading<span className="sr"> {latest.title}</span>
            </a>
          </p>
        </div>
      </article>
      {shown.length > 0 && (
        <div className="sheet older">
          <WorkList works={shown} />
          <p className="leaf-actions">
            <a href="/essays">{older.length > shown.length ? `All ${older.length + 1} essays` : "All essays"}</a>
          </p>
        </div>
      )}
    </section>
  );
}

/** The homepage, from the cover down. */
export default function Home() {
  return (
    <div className="home">
      <Cover />
      <div id="inside" tabIndex={-1}>
        <Latest />
        <Essays />
      </div>
      <footer className="home-foot">
        <h2>Stay in touch</h2>
        <Follow formId="subscribe-home" />
        <p className="fine">
          {site.about.colophon} © {new Date().getFullYear()} {site.name}
        </p>
        <WhereNext places={wanderings()} />
      </footer>
    </div>
  );
}
