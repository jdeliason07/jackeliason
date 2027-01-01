import { OutAction } from "@/components/Glyphs";
import PageShell from "@/components/PageShell";
import SubscribeForm from "@/components/SubscribeForm";
import { profiles, site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "Contact", description: `How to reach ${site.name}.`, path: "/contact" });

/** Only real ways in: the public email when there is one, the profiles, and Korvo for business. */
export default function ContactPage() {
  const korvo = site.ventures.find((venture) => venture.slug === "korvo")!;
  return (
    <PageShell back={{ href: "/", name: "Home" }}>
      <div className="leaf contact">
        <h1 className="memo-title">Contact</h1>
        {site.email && (
          <p className="contact-email">
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        )}
        <section aria-labelledby="say-hello">
          <h2 id="say-hello">Send me a message</h2>
          <ul className="contact-links">
            {profiles().map((link) => (
              <li key={link.url} data-signal="Follow link opened" data-signal-to={link.name}>
                <OutAction href={link.url} me>
                  {link.name}
                </OutAction>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="business">
          <h2 id="business">Business with Korvo</h2>
          <p>{korvo.copy[0]}</p>
          <div data-signal="Korvo visited" data-signal-to="Contact">
            <OutAction href={korvo.url}>{korvo.visit}</OutAction>
          </div>
        </section>
        <section id="follow" aria-labelledby="follow-heading">
          <h2 id="follow-heading">Follow</h2>
          <SubscribeForm id="subscribe-contact" />
          <ul className="contact-links">
            <li data-signal="Follow link opened" data-signal-to="RSS">
              <a className="action" href="/feed.xml">
                <span>RSS: everything new</span>
              </a>
            </li>
            <li data-signal="Follow link opened" data-signal-to="RSS essays">
              <a className="action" href="/rss.xml">
                <span>RSS: essays only</span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
