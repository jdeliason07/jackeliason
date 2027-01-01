import type { Metadata } from "next";
import { NotFoundBody } from "./(site)/not-found";
import PageShell from "@/components/PageShell";
import { site } from "@/lib/config";
import { fontVariables } from "@/lib/fonts";
import "./(site)/site.css";
import "./(site)/works.css";

/**
 * The 404 for addresses that match no route. The root layout lives in app/(site), not app/,
 * so there is no layout here to compose a 404 from; this page carries the site's look on its own.
 */
export const metadata: Metadata = { title: `Not found · ${site.name}` };

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <PageShell>
          <NotFoundBody />
        </PageShell>
      </body>
    </html>
  );
}
