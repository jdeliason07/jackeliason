import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { getEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "About",
  description: site.about.words[0],
  path: "/about",
});

/** The homepage, with the About panel open. */
export default function AboutPage() {
  return <Stage view="about" essays={getEssays()} />;
}
