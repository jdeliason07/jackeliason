import PageShell from "@/components/PageShell";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <PageShell>
      <NotFoundBody />
    </PageShell>
  );
}

/** Shared with app/global-not-found.tsx. */
export function NotFoundBody() {
  return (
    <div className="lost">
      <h1>Not found.</h1>
      <p className="lede">
        There is nothing at this address. Try the <a href="/projects">index</a> or the <a href="/">homepage</a>.
      </p>
    </div>
  );
}
