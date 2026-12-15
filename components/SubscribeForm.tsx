import { newsletterEnabled, site } from "@/lib/config";

/**
 * A plain HTML form that POSTs straight to the newsletter provider.
 * No JavaScript, no iframe, no provider script. Renders nothing until
 * newsletter.formAction and newsletter.emailFieldName are set in lib/config.ts.
 */
export default function SubscribeForm({ id = "subscribe-email" }: { id?: string }) {
  if (!newsletterEnabled()) return null;

  return (
    <form className="subscribe" action={site.newsletter.formAction} method="post">
      <label htmlFor={id}>New essays by email</label>
      <div className="subscribe-row studio">
        <input
          id={id}
          type="email"
          name={site.newsletter.emailFieldName}
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
        <button type="submit">Subscribe</button>
      </div>
    </form>
  );
}
