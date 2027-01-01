import { GlyphIn } from "@/components/Glyphs";
import { site } from "@/lib/config";
import { wanderings } from "@/lib/index-entries";
import Follow from "./Follow";
import WhereNext from "./WhereNext";

type Back = { href: string; name: string };

/**
 * Every page but the homepage and the wall: the name, a way back, and the index along the top;
 * the name, the links, and the year along the bottom. The ground is the site's green water;
 * `film` dims it for the documentary. Links are plain anchors, so each page is a full page load
 * and the homepage stage always starts fresh.
 */
export default function PageShell({ back, film = false, children }: { back?: Back; film?: boolean; children: React.ReactNode }) {
  return (
    <div className={film ? "shell is-film" : "shell"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <SiteNav back={back} />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <SiteFoot />
    </div>
  );
}

export function SiteNav({ back, className = "" }: { back?: Back; className?: string }) {
  return (
    <header className={`nav ${className}`}>
      <a className="brand" href="/">
        {site.name}.
      </a>
      <nav aria-label="Primary">
        <ul className="nav-links">
          {back && (
            <li>
              <a className="nav-back" href={back.href} aria-label={`Back to ${back.name}`}>
                <span aria-hidden="true">←</span> <span>{back.name}</span>
              </a>
            </li>
          )}
          <li>
            <a href="/projects">
              Index <GlyphIn />
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <div className="foot-lead">
        <strong>{site.name}.</strong>
        <WhereNext places={wanderings()} />
      </div>
      <Follow formId="subscribe-foot" />
      <p className="fine">
        {site.about.colophon} © {new Date().getFullYear()} {site.name}
      </p>
    </footer>
  );
}
