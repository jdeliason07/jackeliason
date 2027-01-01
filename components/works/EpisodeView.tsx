import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import type { Fields } from "@/lib/works/rules";
import { lifeLabel } from "@/lib/works/when";
import Prose from "../Prose";
import { numberLabel, Postscripts, Related, type Linked } from "./parts";
import Player from "./Player";

/** An episode: the film first, then everything around it. The studio's preview is this same page. */
export default function EpisodeView({
  work,
  refName,
  html,
  postscripts,
  transcript,
  related,
  label,
  end,
}: {
  work: Partial<Fields>;
  refName?: string;
  html: string;
  postscripts: { date: string; html: string }[];
  transcript: string;
  related: Linked[];
  label?: ReactNode;
  end?: ReactNode;
}) {
  const facts: [string, ReactNode][] = [
    ["When", lifeLabel(work)],
    ["Filmed", work.filmed],
    ["Where", work.place],
    ["Running time", work.runtime],
    ["Released", work.date && <time dateTime={work.date}>{formatDate(work.date)}</time>],
    ["Updated", work.updated && <time dateTime={work.updated}>{formatDate(work.updated)}</time>],
  ];
  return (
    <article className="episode">
      <Player
        refName={refName}
        film={{
          title: work.title ?? "",
          youtube: work.youtube,
          video: work.video,
          captions: work.captions,
          poster: work.poster,
          posterAlt: work.posterAlt,
          aspect: work.aspect,
        }}
      />
      <div className="episode-about">
        <header>
          <p className="episode-no">
            {numberLabel("episode", work)} {label}
          </p>
          <h1>{work.title}</h1>
          <p className="episode-synopsis">{work.summary}</p>
        </header>
        <dl className="episode-facts">
          {facts
            .filter(([, detail]) => detail)
            .map(([term, detail]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
        </dl>
        <Related from="episode" works={related} />
        {html && (
          <section className="episode-notes" aria-label="Notes">
            <Prose html={html} />
          </section>
        )}
        <Postscripts notes={postscripts} />
        {Boolean(work.credits?.length) && (
          <section className="episode-credits" aria-labelledby="credits">
            <h2 id="credits">Credits</h2>
            <ul>
              {work.credits!.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}
        {transcript && (
          <details className="transcript">
            <summary>Transcript</summary>
            <Prose html={transcript} />
          </details>
        )}
        {end}
      </div>
    </article>
  );
}
