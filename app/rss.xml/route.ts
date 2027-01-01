import { site } from "@/lib/config";
import { getWorks } from "@/lib/content";
import { feed } from "@/lib/feed";

/** The essays. Generated once at build time and served as a static file. */
export const dynamic = "force-static";

export const GET = () => feed({ works: getWorks("essay"), title: site.name, description: site.description, path: "/rss.xml", label: false });
