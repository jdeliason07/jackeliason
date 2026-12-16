import { Fragment } from "react";
import { GlyphOn, OutAction } from "@/components/Glyphs";
import { pages, profiles, site, type Venture } from "@/lib/config";
import Prose from "@/components/Prose";
import type { FullEssay } from "@/lib/content";
import { formatDate, readingMinutes } from "@/lib/format";
import DraftLabel from "../DraftLabel";
import StageController from "./StageController";
import AboutTimeline from "./AboutTimeline";
import { KorvoWordmark, RaceWordmark, VatesWordmark } from "./Wordmarks";

/**
 * The homepage: the statement in the top left, every essay beneath it printed in full on its own
 * sheet of paper, and a column down the right edge. The column slides the whole view left onto the
 * index, a page of its own with a row for each venture and About, and back again. Each row opens in
 * place into its own full-screen panel.
 *
 * Without JavaScript this is one long page: the essays, the index, then every panel in turn,
 * and every link goes somewhere real. components/stage/controller.ts runs the drawer and the
 * panels. The same page serves three addresses, each starting in its own place:
 *   /          the essays             (view "home")
 *   /projects  the index              (view "index")
 *   /about     the About panel        (view "about")
 * and /#korvo, /#race-against-cancers, /#vates open a venture's panel.
 */

export type StageView = "home" | "index" | "about";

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

/** The rough edge of a sheet of paper: three tears, so neighbouring sheets never match. */
function PaperEdges() {
  return (
    <svg className="paper-defs" width="0" height="0" aria-hidden="true" focusable="false">
      {[7, 19, 42].map((seed, i) => (
        <filter key={seed} id={`paper-edge-${i}`} x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="4" seed={seed} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="10" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      ))}
    </svg>
  );
}

/** The landing page: every essay, newest first, each printed in full on its own sheet of paper. */
function Essays({ essays }: { essays: FullEssay[] }) {
  return (
    <section className="ledger" aria-labelledby="ledger-heading">
      <div className="ledger-head">
        <h2 className="ledger-heading" id="ledger-heading">
          Essays <span>({String(essays.length).padStart(2, "0")})</span>
        </h2>
        <p>{site.essays.intro}</p>
      </div>
      {essays.length ? (
        <div className="sheets">
          {essays.map((essay, i) => (
            <article className="sheet essay" key={essay.slug} id={`essay-${essay.slug}`} aria-labelledby={`essay-${essay.slug}-title`}>
              <div className="essay-col">
                <p className="meta">
                  <span>No. {number(essays.length - 1 - i)}</span>
                  <a href={`/essays/${essay.slug}`}>
                    <time dateTime={essay.date}>{formatDate(essay.date)}</time>
                  </a>
                  <span>{readingMinutes(essay.body)} min read</span>
                  {essay.draft && <DraftLabel />}
                </p>
                <h3 className="memo-title" id={`essay-${essay.slug}-title`}>
                  {essay.title}
                </h3>
                <blockquote className="pull">{essay.summary}</blockquote>
                <Prose html={essay.html} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="ledger-none">The first essay is on its way.</p>
      )}
    </section>
  );
}

/**
 * The button that opens the index: a column the full height of the right edge, with the names
 * in the index running up it. When the index opens, the column widens into it.
 */
function MenuButton({ essays }: { essays: FullEssay[] }) {
  const flow = (names: string[], className: string) => (
    <span className={`menu-flow ${className}`}>
      {[0, 1].map((copy) => (
        <span className="menu-run" key={copy}>
          {names.map((name, i) => (
            <Fragment key={`${name}-${i}`}>
              <span>{name}</span>
              <i />
            </Fragment>
          ))}
        </span>
      ))}
    </span>
  );
  const index = ["Index", ...site.ventures.map((venture) => venture.name), "About"];
  const writing = ["Essays", ...essays.map((essay) => essay.title)];
  return (
    <a className="menu" href="/projects" data-menu="" aria-label="Go to the index" aria-controls="index" aria-expanded="false">
      <span className="menu-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
      <span className="menu-track" aria-hidden="true">
        {flow(index, "menu-flow-index")}
        {flow(writing.length > 1 ? writing : [...writing, "Essays"], "menu-flow-essays")}
      </span>
      <span className="menu-word" aria-hidden="true">
        <span className="menu-roll">
          <span>Index</span>
          <span>Essays</span>
        </span>
      </span>
    </a>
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

export default function Stage({ view, essays }: { view: StageView; essays: FullEssay[] }) {
  const rows: Row[] = [
    ...site.ventures.map((venture) => ({ slug: venture.slug, href: `/#${venture.slug}`, title: venture.name, label: venture.label })),
    { slug: "about", href: "/about", title: "About", label: site.about.label },
  ];
  const ventures = site.ventures.length;

  return (
    <div className="on-stage" data-view={view} data-site={site.name}>
      <a className="skip" href="/projects" data-menu="">
        Skip to the index
      </a>
      <header className="stage-bar">
        <MenuButton essays={essays} />
      </header>
      <main id="content" tabIndex={-1}>
        <div className="home">
          <h1 className="statement-lines" id="statement" aria-label={site.cover.statement.join(" ")}>
            {site.cover.statement.map((line) => (
              <span className="mask" key={line} aria-hidden="true">
                <span className="line">
                  <span className="settle">{line}</span>
                </span>
              </span>
            ))}
          </h1>
          <Essays essays={essays} />
        </div>
      </main>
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
        <section className="panel panel-about" id="about" aria-labelledby="panel-about-title">
          <AboutPanel index={ventures} />
        </section>
      </div>
      <PaperEdges />
      <StageController />
    </div>
  );
}
