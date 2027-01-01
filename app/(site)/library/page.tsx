import { redirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { site } from "@/lib/config";
import { getLibrary, type Shelved } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Library",
  description: `Books ${site.name} has read, and favorite music.`,
  path: "/library",
});

function Shelf({ id, title, entries }: { id: string; title: string; entries: Shelved[] }) {
  if (!entries.length) return null;
  return (
    <section className="shelf" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul>
        {entries.map((entry, index) => (
          <li key={`${entry.title}-${index}`}>
            <span className="shelf-title">{entry.title}</span>
            <span className="shelf-by">{entry.by}</span>
            {entry.note && <p>{entry.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Books, then music. The entries live in content/library.md; until there are some, the address leads to About. */
export default function LibraryPage() {
  const { books, music } = getLibrary();
  if (!books.length && !music.length) redirect("/about");
  return (
    <PageShell back={{ href: "/about", name: "About" }}>
      <article className="leaf library">
        <h1 className="memo-title">Library</h1>
        <Shelf id="books" title="Books" entries={books} />
        <Shelf id="music" title="Music" entries={music} />
      </article>
    </PageShell>
  );
}
