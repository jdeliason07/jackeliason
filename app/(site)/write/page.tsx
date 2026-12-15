import type { Metadata } from "next";
import { Suspense } from "react";
import Editor from "@/components/Editor";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Write",
  robots: { index: false, follow: false },
};

/** The in-site editor. Static shell; the editor itself checks the session and talks to app/api/editor. */
export default function WritePage() {
  return (
    <PageShell back={{ href: "/essays", name: "Essays" }}>
      <div className="page studio">
        <p className="marker">Studio</p>
        <h1>Write</h1>
        <div className="studio-main">
          <Suspense fallback={<p className="studio-note">Opening the editor…</p>}>
            <Editor />
          </Suspense>
        </div>
      </div>
    </PageShell>
  );
}
