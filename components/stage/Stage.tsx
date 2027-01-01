import { Fragment } from "react";
import { GlyphOn, OutAction } from "@/components/Glyphs";
import { profiles, site, type Venture } from "@/lib/config";
import { indexGroups, wanderings, type IndexEntry } from "@/lib/index-entries";
import WhereNext from "../WhereNext";
import AboutTimeline from "./AboutTimeline";
import Home from "./Home";
import StageController from "./StageController";
import { KorvoWordmark, RaceWordmark, VatesWordmark } from "./Wordmarks";

/**
 * The homepage (Home.tsx), and a column down the right edge. The column slides the whole view
 * left onto the index, a page of its own, and back again. In the index, a venture or About opens
 * in place into its own full-screen panel; every other row is an ordinary link to a page.
 *
 * Without JavaScript this is one long page: the homepage, the index, then every panel in turn,
 * and every link goes somewhere real. components/stage/controller.ts runs the drawer and the
 * panels. The same page serves three addresses, each starting in its own place:
 *   /          the homepage           (view "home")
 *   /projects  the index              (view "index")
 *   /about     the About panel        (view "about")
 * and /#korvo, /#race-against-cancers, /#vates open a venture's panel.
 */

export type StageView = "home" | "index" | "about";

function Expand() {
  return (
    <svg className="expand" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path className="corner corner-a" d="M8 17V8h9" />
      <path className="corner corner-b" d="M24 15v9h-9" />
    </svg>
  );
}

/** `data-slug` is what makes a row open a panel (controller.ts). A row without it is just its link. */
function IndexRow({ entry }: { entry: IndexEntry }) {
  return (
    <li className="item" data-slug={entry.panel}>
      <a className="item-link" href={entry.href} {...(entry.href === "/trajectory" && { "data-signal": "Trajectory opened", "data-signal-to": "Index" })}>
        <span className="item-rule" aria-hidden="true" />
        <span className="item-mask">
          <span className="item-rise">
            <span className="item-title">{entry.title}</span>
          </span>
        </span>
        {entry.note && (
          <span className="item-label">
            <span className="item-roll">
              <span>{entry.note}</span>
              <span aria-hidden="true">{entry.hover ?? entry.note}</span>
            </span>
          </span>
        )}
        {entry.panel ? <Expand /> : <GlyphOn />}
      </a>
    </li>
  );
}

function PanelBar({ slug, title }: { slug: string; title: string }) {
  return (
    <div className="panel-bar">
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
      <div className="panel-actions" {...(venture.slug === "korvo" && { "data-signal": "Korvo visited", "data-signal-to": "Panel" })}>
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

function KorvoPanel({ venture }: { venture: Venture }) {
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
      <PanelBar slug={venture.slug} title={venture.name} />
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

function RacePanel({ venture }: { venture: Venture }) {
  return (
    <>
      <PanelBar slug={venture.slug} title={venture.name} />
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

function VatesPanel({ venture }: { venture: Venture }) {
  return (
    <>
      <PanelBar slug={venture.slug} title={venture.name} />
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

/**
 * The button that opens the index: a column the full height of the right edge, with the names in
 * the index running up it. When the index opens, the column slides across with it and reads the
 * greeting back.
 */
function MenuButton() {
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
  const names = indexGroups().flatMap((group) => group.entries.map((entry) => entry.title));
  return (
    <a className="menu" href="/projects" data-menu="" aria-label="Go to the index" aria-controls="index" aria-expanded="false">
      <span className="menu-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
      <span className="menu-word" aria-hidden="true">
        <span className="menu-roll">
          <span>Index</span>
          <span>Home</span>
        </span>
      </span>
      <span className="menu-track" aria-hidden="true">
        {flow(names, "menu-flow-index")}
        {flow([...site.cover.statement, ...site.cover.statement], "menu-flow-home")}
      </span>
    </a>
  );
}

function AboutPanel() {
  const { about } = site;
  const links = profiles();
  return (
    <>
      <PanelBar slug="about" title="About" />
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
          <p data-in="lift" data-at={620}>
            {site.cover.line}
          </p>
          <p className="about-ways" data-in="lift" data-at={650}>
            <a href="/autobiography">Autobiography</a>
            <a href="/documentary">Documentary</a>
          </p>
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
                <a href={venture.url}>{venture.name}</a>: {venture.facts[0].detail}. {venture.copy.join(" ")}
              </p>
            ))}
          </div>
        </section>
        <section className="about-passage" aria-labelledby="about-pages">
          <div className="entry">
            <h2 id="about-pages">On this site</h2>
            <ul className="about-pages">
              {indexGroups()
                .flatMap((group) => group.entries)
                .filter((entry) => !entry.panel)
                .map((entry) => (
                  <li key={entry.href}>
                    <a className="action" href={entry.href}>
                      <span>{entry.title}</span>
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

export default function Stage({ view }: { view: StageView }) {
  return (
    <div className="on-stage" data-view={view} data-site={site.name}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="stage-bar">
        <MenuButton />
      </header>
      <main id="content" tabIndex={-1}>
        <Home />
      </main>
      <nav className="directory" id="index" aria-labelledby="index-heading">
        <h2 className="directory-heading" id="index-heading" tabIndex={-1}>
          {site.indexHeading}
        </h2>
        <div className="groups">
          {indexGroups().map((group) => (
            <section className={group.lead ? "group is-lead" : "group"} key={group.name} aria-label={group.name}>
              <h3 className="group-name">{group.name}</h3>
              <ul className="items">
                {group.entries.map((entry) => (
                  <IndexRow key={entry.href} entry={entry} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="directory-foot">
          <WhereNext places={wanderings()} />
          {/* Shown only in the author's own browser (lib/author.ts). */}
          <a className="author-only" href="/write">
            Write
          </a>
        </div>
      </nav>
      <div className="panels">
        {site.ventures.map((venture) => {
          const Layout = ventureLayouts[venture.slug];
          return (
            <section key={venture.slug} className={`panel panel-${venture.slug}`} id={venture.slug} aria-labelledby={`panel-${venture.slug}-title`}>
              <Layout venture={venture} />
            </section>
          );
        })}
        <section className="panel panel-about" id="about" aria-labelledby="panel-about-title">
          <AboutPanel />
        </section>
      </div>
      <StageController />
    </div>
  );
}
