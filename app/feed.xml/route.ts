import { site } from "@/lib/config";
import { getReleases } from "@/lib/content";
import { feed } from "@/lib/feed";

/** Everything new, of every kind. Generated once at build time and served as a static file. */
export const dynamic = "force-static";

export const GET = () =>
  feed({ works: getReleases(), title: `${site.name}: everything new`, description: site.description, path: "/feed.xml", label: true });
