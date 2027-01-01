import { site } from "./config";
import { lastChanged, renderWork, type Work } from "./content";
import { hrefOf, kinds } from "./works/kinds";
import { youtubeWatch } from "./works/media";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const cdata = (text: string) => `<![CDATA[${text.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

/** "2026-11-23" as an RFC 822 date at midnight UTC, independent of the server's timezone. */
const rfc822 = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();

/**
 * An RSS feed of published works. Each item's id is its permanent address, so a piece is never
 * announced twice, whichever feed carries it and however often it's edited.
 */
export async function feed({ works, title, description, path, label }: { works: Work[]; title: string; description: string; path: string; label: boolean }): Promise<Response> {
  const published = works.filter((work) => !work.draft);
  const items = await Promise.all(
    published.map(async (work) => {
      const url = `${site.url}${hrefOf(work)}`;
      const rendered = await renderWork(work, site.url);
      const watch = work.kind === "episode" ? `<p><a href="${escape(work.youtube ? youtubeWatch(work.youtube) : url)}">Watch: ${escape(work.title)}</a></p>` : "";
      const facts = [work.method, work.observations, work.result, work.changed].filter(Boolean).map((text) => `<p>${escape(text!)}</p>`);
      const html = [watch, ...facts, rendered.html, ...rendered.postscripts.map((note) => `<h2>Postscript, ${note.date}</h2>${note.html}`)].filter(Boolean).join("\n");
      return [
        "    <item>",
        `      <title>${escape(work.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${rfc822(work.date)}</pubDate>`,
        `      <dc:creator>${escape(site.name)}</dc:creator>`,
        ...(label ? [`      <category>${escape(kinds[work.kind].name)}</category>`] : []),
        `      <description>${escape(work.summary)}</description>`,
        ...(html ? [`      <content:encoded>${cdata(html)}</content:encoded>`] : []),
        "    </item>",
      ].join("\n");
    }),
  );

  // The newest publication or revision date, so the feed only changes when content does.
  const latest = published.map(lastChanged).sort().at(-1);

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escape(title)}</title>`,
    `    <link>${site.url}</link>`,
    `    <description>${escape(description)}</description>`,
    "    <language>en-us</language>",
    `    <atom:link href="${site.url}${path}" rel="self" type="application/rss+xml"/>`,
    ...(latest ? [`    <lastBuildDate>${rfc822(latest)}</lastBuildDate>`] : []),
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
