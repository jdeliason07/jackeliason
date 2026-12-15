import PageShell from "@/components/PageShell";
import Prose from "@/components/Prose";
import { site } from "@/lib/config";
import { getPage, renderPage } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Now",
  description: `What ${site.name} is focused on now.`,
  path: "/now",
});

/** What I'm focused on now: content/now.md. */
export default async function NowPage() {
  const page = getPage("now");
  const html = await renderPage(page);

  return (
    <PageShell back={{ href: "/about", name: "About" }}>
      <article className="page">
        <p className="marker">Now</p>
        <h1>Now</h1>
        {page.updated && (
          <p className="meta">
            Updated <time dateTime={page.updated}>{formatDate(page.updated)}</time>
          </p>
        )}
        <div className="page-body">
          <Prose html={html} />
        </div>
      </article>
    </PageShell>
  );
}
