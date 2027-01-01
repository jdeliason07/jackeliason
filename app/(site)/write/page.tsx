import type { Metadata } from "next";
import { Suspense } from "react";
import Studio from "@/components/studio/Studio";
import { SiteNav } from "@/components/PageShell";
import { getReleases } from "@/lib/content";

export const metadata: Metadata = {
  title: "Write",
  robots: { index: false, follow: false },
};

/** The studio. Static shell; the studio itself checks the session and talks to app/api/editor. */
export default function WritePage() {
  const published = getReleases()
    .filter((work) => !work.draft)
    .map(({ kind, slug, title, number }) => ({ kind, slug, title, number }));
  return (
    <div className="shell">
      <SiteNav back={{ href: "/", name: "Home" }} />
      <main id="content">
        <div className="leaf studio">
          <h1 className="memo-title">Write</h1>
          <Suspense fallback={<p className="studio-note">Opening the studio…</p>}>
            <Studio published={published} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
