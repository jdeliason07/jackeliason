import { Fragment } from "react";
import { GlyphIn, GlyphOn, OutAction } from "@/components/Glyphs";
import { pages, profiles, site, type Venture } from "@/lib/config";
import type { Essay } from "@/lib/content";
import { formatMonth, readingMinutes } from "@/lib/format";
import DraftLabel from "../DraftLabel";
import StageController from "./StageController";
import AboutTimeline from "./AboutTimeline";
import { KorvoWordmark, RaceWordmark, VatesWordmark } from "./Wordmarks";

/**
 * The homepage: a cover, an index beneath it, and a panel for each row of the index.
 *
 * Without JavaScript this is one long page: the cover, the index, then every panel in turn,
 * and every link goes somewhere real. components/stage/controller.ts turns it into a single
 * fixed composition: scrolling draws the cover away and the index in, and a row opens in place
 * into its panel. The same page serves four addresses, each starting in its own place:
 *   /          the cover          (view "intro")
 *   /projects  the index          (view "index")
 *   /essays    the Essays panel   (view "essays")
 *   /about     the About panel    (view "about")
 * and /#korvo, /#race-against-cancers, /#vates open a venture's panel.
 */

export type StageView = "intro" | "index" | "essays" | "about";

type Row = { slug: string; href: string; title: string; label: { rest: string; hover: string } };

const number = (index: number) => String(index + 1).padStart(2, "0");

function Expand() {
  return (
    <svg className="expand" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path className="corner corner-a" d="M8 17V8h9" />
      <path className="corner corner-b" d="M24 15v9h-9" />
    </svg>
  );
}

function IndexRow({ row, index }: { row: Row; index: number }) {
  return (
    <li className="item" data-slug={row.slug}>
      <a className="item-link" href={row.href}>
        <span className="item-rule" aria-hidden="true" />
        <span className="item-no" aria-hidden="true">
          {number(index)}
        </span>
        <span className="item-mask">
          <span className="item-rise">
            <span className="item-title">{row.title}</span>
          </span>
        </span>
        <span className="item-label">
          <span className="item-roll">
            <span>{row.label.rest}</span>
            <span aria-hidden="true">{row.label.hover}</span>
          </span>
        </span>
        <Expand />
      </a>
    </li>
  );
}

function PanelBar({ slug, title, index }: { slug: string; title: string; index: number }) {
  return (
    <div className="panel-bar">
      <span className="panel-no" aria-hidden="true">
        {number(index)}
      </span>
      <h2 className="panel-title" id={`panel-${slug}-title`} tabIndex={-1}>
        {title}
      </h2>
      <a className="panel-close" href="/projects" aria-label={`Close ${title} and return to the index`}>
        <span>Close</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" />
        </svg>
      </a>
    </div>
  );
}

/** A panel's text, facts, and link out. `at` is when the first piece arrives; the rest follow it. */
function PanelInfo({ venture, at }: { venture: Venture; at: number }) {
  return (
    <div className="panel-info">
      <PanelCopy venture={venture} at={at} />
      <PanelFacts venture={venture} at={at + 40} />
      <div className="panel-actions">
        <OutAction href={venture.url} enter="lift" at={at + 100}>
          {venture.visit}
        </OutAction>
      </div>
    </div>
  );
}

function PanelCopy({ venture, at }: { venture: Venture; at: number }) {
  return (
    <div className="panel-copy">
      {venture.copy.map((paragraph, i) => (
        <p key={i} data-in="lift" data-at={at + i * 60}>
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function PanelFacts({ venture, at }: { venture: Venture; at: number }) {
  return (
    <dl className="panel-facts">
      {venture.facts.map((fact, i) => (
        <div key={fact.term} data-in="lift" data-at={at + i * 50}>
          <dt>{fact.term}</dt>
          <dd>{fact.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function KorvoPanel({ venture, index }: { venture: Venture; index: number }) {
  // Five lines in, one line out: many calls, one answer.
  const signals = [
    "M0 8H430C700 8 760 40 900 40",
    "M0 24H464C712 24 760 40 900 40",
    "M0 40H498C724 40 760 40 900 40",
    "M0 56H532C736 56 760 40 900 40",
    "M0 72H566C748 72 760 40 900 40",
  ];
  return (
    <>
      <PanelBar slug={venture.slug} title={venture.name} index={index} />
      <div className="panel-hero">
        <KorvoWordmark />
      </div>
      <svg className="signals" viewBox="0 0 1400 80" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {signals.map((d, i) => (
          <path key={d} className={`signal signal-${i + 1}`} data-in="stroke" data-at={230 + i * 35} pathLength={1} d={d} />
        ))}
        <path className="signal signal-one" data-in="stroke" data-at={430} pathLength={1} d="M900 40H1400" />
      </svg>
      <PanelInfo venture={venture} at={400} />
    </>
  );
}

function RacePanel({ venture, index }: { venture: Venture; index: number }) {
  return (
    <>
      <PanelBar slug={venture.slug} title={venture.name} index={index} />
      <i className="pin pin-a" aria-hidden="true" />
      <i className="pin pin-b" aria-hidden="true" />
      <i className="pin pin-c" aria-hidden="true" />
      <i className="pin pin-d" aria-hidden="true" />
      <div className="panel-hero">
        <RaceWordmark />
      </div>
      <div className="race-field">
        <svg className="race-line" data-in="trace" data-at={420} viewBox="0 0 1400 420" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="M-40 250C150 250 210 40 400 40S660 215 820 215 1060 30 1220 30 1370 120 1440 150" />
        </svg>
        <ul className="race-figures">
          {site.raceFigures.map((item, i) => (
            <li key={item.figure} data-in="dash" data-at={520 + i * 50}>
              <strong>{item.date ? <time dateTime={item.date}>{item.figure}</time> : item.figure}</strong> <span>{item.line}</span>
            </li>
          ))}
        </ul>
      </div>
      <PanelInfo venture={venture} at={560} />
    </>
  );
}

function VatesPanel({ venture, index }: { venture: Venture; index: number }) {
  return (
    <>
      <PanelBar slug={venture.slug} title={venture.name} index={index} />
      <div className="vates-side">
        <p className="vates-line" data-in="rise" data-at={380}>
          {site.vatesLine}
        </p>
        <PanelCopy venture={venture} at={470} />
        <PanelFacts venture={venture} at={540} />
        <div className="panel-actions">
          <OutAction href={venture.url} enter="lift" at={600}>
            {venture.visit}
          </OutAction>
        </div>
      </div>
      <div className="panel-hero">
        <VatesWordmark />
      </div>
    </>
  );
}

const ventureLayouts = { korvo: KorvoPanel, "race-against-cancers": RacePanel, vates: VatesPanel };

function EssaysPanel({ essays, index }: { essays: Essay[]; index: number }) {
  return (
    <>
      <PanelBar slug="essays" title="Essays" index={index} />
      <div className="essays-sheet">
        <div className="essays-head">
          <p data-in="lift" data-at={260}>
            {site.essays.intro}
          </p>
        </div>
        {essays.length ? (
          <ol className="essays-entries">
            {essays.map((essay, i) => {
              const at = 300 + Math.min(i, 4) * 60;
              return (
                <li className="essays-entry" key={essay.slug}>
                  <a href={`/essays/${essay.slug}`}>
                    <p className="essays-meta" data-in="lift" data-at={at}>
                      <time dateTime={essay.date}>{formatMonth(essay.date)}</time>
                      <span>{readingMinutes(essay.body)} min read</span>
                      {essay.draft && <DraftLabel />}
                    </p>
                    <h3 data-in="rise" data-at={at + 30}>
                      {essay.title}
                    </h3>
                    <p className="essays-excerpt" data-in="lift" data-at={at + 90}>
                      {essay.summary}
                    </p>
                    <p className="essays-read" data-in="lift" data-at={at + 130}>
                      <span>Read</span>
                      <GlyphOn />
                    </p>
                  </a>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="essays-none" data-in="lift" data-at={300}>
            The first essay is on its way.
          </p>
        )}
      </div>
    </>
  );
}

function AboutPanel({ index }: { index: number }) {
  const { about } = site;
  const links = profiles();
  return (
    <>
      <PanelBar slug="about" title="About" index={index} />
      <div className="about-open">
        <p className="about-name">
          {about.name.map((part, i) => (
            <Fragment key={part}>
              {i > 0 && " "}
              <span data-in="rise" data-at={430 + i * 50}>
                {part}
              </span>
            </Fragment>
          ))}
        </p>
        <div className="about-words">
          {about.words.map((paragraph, i) => (
            <p key={i} data-in="lift" data-at={560 + i * 40}>
              {paragraph}
            </p>
          ))}
        </div>
        <ul className="about-links" aria-label="Elsewhere">
          {links.map((link, i) => (
            <li key={link.url} data-in="lift" data-at={680 + Math.min(i, 5) * 40}>
              <OutAction href={link.url} me>
                {link.name}
              </OutAction>
            </li>
          ))}
          {site.email && (
            <li data-in="lift" data-at={920}>
              <a className="action" href={`mailto:${site.email}`}>
                <span>Email</span>
                <GlyphOn />
              </a>
            </li>
          )}
        </ul>
      </div>
      <AboutTimeline chapters={about.timeline} />
      <div className="about-record">
        <section className="about-passage" aria-labelledby="about-building">
          <div className="entry">
            <h2 id="about-building">What I’m building</h2>
            {site.ventures.map((venture) => (
              <p key={venture.slug}>
                <a href={venture.url}>{venture.name}</a>. {venture.copy.join(" ")}
              </p>
            ))}
          </div>
        </section>
        <section className="about-passage" aria-labelledby="about-pages">
          <div className="entry">
            <h2 id="about-pages">On this site</h2>
            <ul className="about-pages">
              {pages.map((page) => (
                <li key={page.href}>
                  <a className="action" href={page.href}>
                    <span>{page.name}</span>
                    <GlyphOn />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <p className="about-colophon">
          {about.colophon} © {new Date().getFullYear()} {site.name}
        </p>
      </div>
    </>
  );
}

export default function Stage({ view, essays }: { view: StageView; essays: Essay[] }) {
  const rows: Row[] = [
    ...site.ventures.map((venture) => ({ slug: venture.slug, href: `/#${venture.slug}`, title: venture.name, label: venture.label })),
    {
      slug: "essays",
      href: "/essays",
      title: "Essays",
      label: { rest: site.essays.label, hover: `${essays.length} published` },
    },
    { slug: "about", href: "/about", title: "About", label: site.about.label },
  ];
  const ventures = site.ventures.length;

  return (
    <div className="on-stage" data-view={view} data-site={site.name}>
      <a className="skip" href="/projects" data-to-index="">
        Skip to the index
      </a>
      <header className="stage-bar">
        <a className="brand" href="/">
          {site.name}.
        </a>
        <a className="turn" href="/projects" data-to-index="">
          <span className="turn-roll">
            <span>Index</span>
            <span aria-hidden="true">Intro</span>
          </span>
          <GlyphIn />
        </a>
      </header>
      <main id="content" tabIndex={-1}>
        <div className="track">
          <div className="stage">
            <section className="cover" aria-labelledby="statement">
              <p className="spine">{site.cover.spine}</p>
              <h1 className="statement-lines" id="statement">
                {site.cover.statement.map((line) => (
                  <span className="mask" key={line}>
                    <span className="line">
                      <span className="settle">{line}</span>
                    </span>
                  </span>
                ))}
              </h1>
              <div className="cover-foot">
                <p>{site.name}</p>
                <p>{site.cover.foot}</p>
              </div>
            </section>
            <nav className="directory" id="index" aria-labelledby="index-heading">
              <h2 className="directory-heading" id="index-heading" tabIndex={-1}>
                <span className="mask">
                  <span className="line">{site.indexHeading}</span>
                </span>
              </h2>
              <ol className="items">
                {rows.map((row, i) => (
                  <IndexRow key={row.slug} row={row} index={i} />
                ))}
              </ol>
            </nav>
            <p className="cue" aria-hidden="true">
              <span>Scroll</span>
            </p>
            <span className="ground-rule" aria-hidden="true" />
          </div>
        </div>
        <div className="panels">
          {site.ventures.map((venture, i) => {
            const Layout = ventureLayouts[venture.slug];
            return (
              <section
                key={venture.slug}
                className={`panel panel-${venture.slug}`}
                id={venture.slug}
                aria-labelledby={`panel-${venture.slug}-title`}
              >
                <Layout venture={venture} index={i} />
              </section>
            );
          })}
          <section className="panel panel-essays" id="essays" aria-labelledby="panel-essays-title">
            <EssaysPanel essays={essays} index={ventures} />
          </section>
          <section className="panel panel-about" id="about" aria-labelledby="panel-about-title">
            <AboutPanel index={ventures + 1} />
          </section>
        </div>
      </main>
      <StageController />
    </div>
  );
}
