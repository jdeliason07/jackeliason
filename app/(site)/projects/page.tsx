import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { getEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Index",
  description: `Everything on ${site.name}’s site: ${site.ventures.map((venture) => venture.name).join(", ")}, essays, and more.`,
  path: "/projects",
});

/** The homepage, starting at the index. */
export default function IndexPage() {
  return <Stage view="index" essays={getEssays()} />;
}
