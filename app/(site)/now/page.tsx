import { redirect } from "next/navigation";
import EditButton from "@/components/EditButton";
import PageShell from "@/components/PageShell";
import Prose from "@/components/Prose";
import { site } from "@/lib/config";
import { getNow, renderNow } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Now",
  description: `What ${site.name} is focused on now.`,
  path: "/now",
});

/** What I'm focused on now: content/now.md. Until there is one, the address leads to About. */
export default async function NowPage() {
  const now = getNow();
  if (!now) redirect("/about");
  return (
    <PageShell back={{ href: "/about", name: "About" }}>
      <article className="leaf now">
        <h1 className="memo-title">Now</h1>
        <p className="meta">
          As of <time dateTime={now.updated}>{formatDate(now.updated)}</time>
        </p>
        <Prose html={await renderNow(now)} />
      </article>
      <EditButton now />
    </PageShell>
  );
}
