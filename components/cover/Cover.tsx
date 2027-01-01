import { Fragment } from "react";
import { site } from "@/lib/config";
import { getWorks, type Work } from "@/lib/content";
import { coverSample } from "@/lib/wall-photos";
import { hrefOf, refOf } from "@/lib/works/kinds";
import Resume from "../works/Resume";
import Preview from "./Preview";
import Water from "./Water";

const listed = (works: Work[]) => works.map((work) => ({ ref: refOf(work), title: work.title, href: hrefOf(work) }));

/** Each letter floats by itself (water.ts). Screen readers get the whole sentence. */
function Floating({ line, from }: { line: string; from: number }) {
  let i = from;
  return line.split(" ").map((word, w) => (
    <Fragment key={w}>
      {w > 0 && " "}
      <span className="word">
        {[...word].map((letter) => (
          <span className="float" key={i} style={{ "--i": i++ } as React.CSSProperties}>
            {letter}
          </span>
        ))}
      </span>
    </Fragment>
  ));
}

/**
 * The opening screen: whose site this is, the two ways to follow along, and Trajectory drifting by
 * on the open water.
 */
export default function Cover() {
  const chapters = getWorks("chapter");
  const episodes = getWorks("episode");
  const { statement, line } = site.cover;
  const starts = statement.map((_, n) => statement.slice(0, n).join("").length);
  return (
    <section className="cover" id="cover" aria-labelledby="statement">
      <Water />
      <div className="cover-words">
        <p className="cover-name">{site.name}</p>
        <h1 className="statement" id="statement" aria-label={statement.join(" ")}>
          {statement.map((words, n) => (
            <span className="statement-line" key={words} aria-hidden="true">
              <Floating line={words} from={starts[n]} />
            </span>
          ))}
        </h1>
        <p className="cover-line">{line}</p>
        <ul className="ways">
          <li>
            <a className="way way-book" href="/autobiography">
              <span className="way-name">
                Autobiography
                <svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path pathLength={1} d="M3 9C38 3 62 12 97 8s58-6 92-1 66 4 108-2" />
                </svg>
              </span>
              {chapters.length > 0 && <small>Read the chapters</small>}
            </a>
          </li>
          <li>
            <a className="way way-film" href="/documentary">
              <span className="way-name">Documentary</span>
              {episodes.length > 0 && <small>Watch the episodes</small>}
            </a>
          </li>
        </ul>
        <Resume listed={listed(chapters)} />
        <Resume listed={listed(episodes)} />
      </div>
      <Preview items={coverSample()} caption={site.trajectory.caption} />
    </section>
  );
}
