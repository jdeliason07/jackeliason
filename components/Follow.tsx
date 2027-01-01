import { profiles, site } from "@/lib/config";
import SubscribeForm from "./SubscribeForm";

/** The ways to hear about what comes next. Works with or without an email provider. */
export default function Follow({ contact = true, formId }: { contact?: boolean; formId?: string }) {
  return (
    <div className="follow">
      <SubscribeForm id={formId} />
      <ul className="follow-links">
        {profiles().map((link) => (
          <li key={link.url}>
            <a href={link.url} rel="me" data-signal="Follow link opened" data-signal-to={link.name}>
              {link.name}
            </a>
          </li>
        ))}
        <li>
          <a href="/feed.xml" data-signal="Follow link opened" data-signal-to="RSS">
            RSS
          </a>
        </li>
        {site.email && (
          <li>
            <a href={`mailto:${site.email}`}>Email</a>
          </li>
        )}
        {contact && (
          <li>
            <a href="/contact">Contact</a>
          </li>
        )}
      </ul>
    </div>
  );
}
