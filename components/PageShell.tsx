import { GlyphIn } from "@/components/Glyphs";
import { profiles, site } from "@/lib/config";

type Back = { href: string; name: string };

/**
 * Every page but the homepage: the name, a way back, and the index along the top; the name,
 * the links, and the year along the bottom. Links are plain anchors, so each page is a
 * full page load and the homepage stage always starts fresh.
 */
export default function PageShell({ back, children }: { back?: Back; children: React.ReactNode }) {
  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="nav">
        <a className="brand" href="/">
          {site.name}.
        </a>
        <nav aria-label="Primary">
          <ul className="nav-links">
            {back && (
              <li>
                <a className="nav-back" href={back.href} aria-label={`Back to ${back.name}`}>
                  <span aria-hidden="true">←</span> <span className="nav-back-name">{back.name}</span>
                  <span className="nav-back-short">Back</span>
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
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <SiteFoot />
    </div>
  );
}

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <div>
        <strong>{site.name}.</strong>
        <p className="fine">{site.about.colophon}</p>
      </div>
      <ul>
        {profiles().map((link) => (
          <li key={link.url}>
            <a href={link.url} rel="me">
              {link.name}
            </a>
          </li>
        ))}
        {site.email && (
          <li>
            <a href={`mailto:${site.email}`}>Email</a>
          </li>
        )}
      </ul>
      <p className="fine">
        © {new Date().getFullYear()} {site.name}
      </p>
    </footer>
  );
}
