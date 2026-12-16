import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { getFullEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Index",
  description: `Everything on ${site.name}’s site: ${site.ventures.map((venture) => venture.name).join(", ")}, essays, and more.`,
  path: "/projects",
});

/** The homepage, with the index open. */
export default async function IndexPage() {
  return <Stage view="index" essays={await getFullEssays()} />;
}
