import type { MetadataRoute } from "next";
import { site } from "@/lib/config";
import { getNow, getReleases, getWorks, lastChanged, populated } from "@/lib/content";
import { hrefOf } from "@/lib/works/kinds";

/** Every public page that has something on it. */
export default function sitemap(): MetadataRoute.Sitemap {
  const works = getReleases().filter((work) => !work.draft);
  const has = populated();
  const latest = (list: typeof works) => list.map(lastChanged).sort().at(-1);

  return [
    { url: site.url, lastModified: latest(works) },
    { url: `${site.url}/projects` },
    { url: `${site.url}/about` },
    { url: `${site.url}/autobiography`, lastModified: latest(getWorks("chapter")) },
    { url: `${site.url}/documentary`, lastModified: latest(getWorks("episode")) },
    ...(has.chapters || has.episodes ? [{ url: `${site.url}/timeline` }] : []),
    { url: `${site.url}/trajectory` },
    { url: `${site.url}/matrix` },
    { url: `${site.url}/essays`, lastModified: latest(getWorks("essay")) },
    ...(has.letters ? [{ url: `${site.url}/letters` }] : []),
    ...(has.experiments ? [{ url: `${site.url}/experiments` }] : []),
    ...(has.now ? [{ url: `${site.url}/now`, lastModified: getNow()!.updated }] : []),
    ...(has.library ? [{ url: `${site.url}/library` }] : []),
    { url: `${site.url}/contact` },
    ...works.map((work) => ({ url: `${site.url}${hrefOf(work)}`, lastModified: lastChanged(work) })),
  ];
}
