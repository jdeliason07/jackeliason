import { GET as everything } from "@/app/feed.xml/route";
import { GET as essays } from "@/app/rss.xml/route";
import sitemap from "@/app/sitemap";
import { getLinks, getNow, getReleases, getWorks, populated } from "@/lib/content";

/** Prints everything public about the folder in CONTENT_DIR. Run by content.test.ts, in a process of its own. */
async function main() {
  const links = getLinks();
  console.log(
    JSON.stringify({
      releases: getReleases().map((work) => `${work.kind}/${work.slug}`),
      chapters: getWorks("chapter").map((work) => work.slug),
      links: Object.fromEntries(getReleases().map((work) => [`${work.kind}/${work.slug}`, links.related(work).map((each) => each.slug)])),
      populated: populated(),
      now: getNow(),
      feed: await (await everything()).text(),
      essays: await (await essays()).text(),
      sitemap: sitemap().map((entry) => entry.url),
    }),
  );
}
void main();
