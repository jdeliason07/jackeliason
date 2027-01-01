"use client";

import { useEffect, useRef, useState } from "react";
import { readingMinutes } from "@/lib/format";
import { ImageError, renderMarkdown } from "@/lib/markdown";
import { hrefOf, parseRef } from "@/lib/works/kinds";
import ChapterView from "../works/ChapterView";
import EpisodeView from "../works/EpisodeView";
import type { Linked } from "../works/parts";
import WritingView from "../works/WritingView";
import { finalText, toFields, type Piece } from "./forms";

type Shown = { html: string; postscripts: { date: string; html: string }[]; transcript: string; problems: string[] };

/**
 * The page as it will look, made from the very components the site uses. It's put together here,
 * in the browser: a private draft is never sent anywhere to be previewed. Photos come from the
 * live site, or from this tab if they were added a moment ago.
 */
export default function Preview({ piece, titles, photos, onClose }: { piece: Piece; titles: Linked[]; photos: Map<string, string>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    let stale = false;
    const problems: string[] = [];
    const render = async (markdown: string) => {
      if (!markdown.trim()) return "";
      const options = {
        source: "this piece",
        assetBase: piece.kind === "now" ? undefined : hrefOf({ kind: piece.kind, slug: piece.slug || "untitled" }),
        readImage: async (pathname: string) => {
          const response = await fetch(photos.get(pathname) ?? pathname).catch(() => null);
          return response?.ok && !response.headers.get("content-type")?.includes("html") ? new Uint8Array(await response.arrayBuffer()) : null;
        },
      };
      let html: string;
      try {
        html = await renderMarkdown(markdown, options);
      } catch (error) {
        if (!(error instanceof ImageError)) throw error;
        problems.push(...error.problems);
        // Show the words anyway, without the photos that aren't there.
        html = await renderMarkdown(markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, ""), options);
      }
      for (const [path, url] of photos) html = html.replaceAll(`src="${path}"`, `src="${url}"`);
      return html;
    };
    void (async () => {
      const next: Shown = {
        html: await render(finalText(piece)),
        postscripts: await Promise.all(piece.postscripts.map(async (note) => ({ date: note.date || "2000-01-01", html: await render(note.text) }))),
        transcript: await render(piece.transcript),
        problems,
      };
      if (!stale) setShown(next);
    })();
    return () => {
      stale = true;
    };
  }, [piece, photos]);

  const fields = Object.fromEntries(Object.entries(toFields(piece.kind, piece.values)).filter(([, value]) => value !== null)) as Parameters<typeof ChapterView>[0]["work"];
  if (fields.poster) fields.poster = photos.get(fields.poster) ?? fields.poster;
  const related = [...(fields.related ?? []), ...(fields.sameMoment ?? [])].flatMap((ref) => {
    const at = parseRef(ref);
    const known = at && titles.find((work) => work.kind === at.kind && work.slug === at.slug);
    return known ? [known] : [];
  });

  return (
    <dialog ref={dialog} className={piece.kind === "episode" ? "studio-preview shell is-dark" : "studio-preview shell"} aria-label="Preview" onClose={onClose}>
      <div className="studio-preview-bar">
        <span>Preview, on this device only</span>
        <button type="button" className="small-control" onClick={() => dialog.current?.close()} autoFocus>
          Back to writing
        </button>
      </div>
      {shown && shown.problems.length > 0 && (
        <ul className="studio-preview-problems" role="alert">
          {shown.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {/* Links stay put, so a stray tap can't leave the draft behind. Playing the film is fine. */}
      <div
        onClick={(event) => {
          const link = (event.target as Element).closest("a");
          if (link && !link.classList.contains("still")) event.preventDefault();
        }}
      >
        {!shown ? (
          <p className="studio-preview-wait">Setting the page…</p>
        ) : piece.kind === "chapter" ? (
          <ChapterView work={fields} html={shown.html} postscripts={shown.postscripts} minutes={readingMinutes(piece.text)} related={related} />
        ) : piece.kind === "episode" ? (
          <EpisodeView work={fields} html={shown.html} postscripts={shown.postscripts} transcript={shown.transcript} related={related} />
        ) : piece.kind === "now" ? (
          <article className="leaf now">
            <h1 className="memo-title">Now</h1>
            <div className="entry" dangerouslySetInnerHTML={{ __html: shown.html }} />
          </article>
        ) : (
          <WritingView kind={piece.kind} work={fields} html={shown.html} postscripts={shown.postscripts} minutes={readingMinutes(piece.text)} related={related} />
        )}
      </div>
    </dialog>
  );
}
