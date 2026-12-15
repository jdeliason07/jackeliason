import PageShell from "@/components/PageShell";
import { site } from "@/lib/config";
import { books, songs } from "@/lib/library";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Library",
  description: `Books ${site.name} has read, and favorite music.`,
  path: "/library",
});

const number = (index: number) => String(index + 1).padStart(2, "0");

function Shelf({ id, title, entries }: { id: string; title: string; entries: { title: string; by: string }[] }) {
  return (
    <section className="shelf" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ol>
        {entries.map((entry, index) => (
          <li key={`${entry.title}-${index}`}>
            <span className="shelf-no" aria-hidden="true">
              {number(index)}
            </span>
            <span className="shelf-title">{entry.title}</span>
            <span className="shelf-by">{entry.by}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Books, then music: two ruled lists. The entries live in lib/library.ts. */
export default function LibraryPage() {
  return (
    <PageShell back={{ href: "/about", name: "About" }}>
      <article className="page">
        <p className="marker">Library</p>
        <h1>Library</h1>
        <p className="lede">Books I’ve read, and music I love.</p>
        <Shelf id="books" title="Books" entries={books.map((book) => ({ title: book.title, by: book.author }))} />
        <Shelf id="music" title="Music" entries={songs.map((song) => ({ title: song.title, by: song.artist }))} />
      </article>
    </PageShell>
  );
}
