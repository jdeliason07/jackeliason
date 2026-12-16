import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { getFullEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "About",
  description: site.about.words[0],
  path: "/about",
});

/** The homepage, with the About panel open. */
export default async function AboutPage() {
  return <Stage view="about" essays={await getFullEssays()} />;
}
