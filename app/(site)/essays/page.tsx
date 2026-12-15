import EditButton from "@/components/EditButton";
import Stage from "@/components/stage/Stage";
import { site } from "@/lib/config";
import { getEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Essays",
  description: `Every essay by ${site.name}, newest first.`,
  path: "/essays",
});

/** The homepage, with the Essays panel open. */
export default function EssaysPage() {
  return (
    <>
      <Stage view="essays" essays={getEssays()} />
      <EditButton />
    </>
  );
}
