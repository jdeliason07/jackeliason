import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Index",
  description: `Everything on ${site.name}’s site: the autobiography, the documentary, Trajectory, essays, ${site.ventures.map((venture) => venture.name).join(", ")}.`,
  path: "/projects",
});

/** The homepage, with the index open. */
export default function IndexPage() {
  return <Stage view="index" />;
}
