import ArchivePage from "@/components/works/ArchivePage";
import { site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "Essays", description: `Every essay by ${site.name}, newest first.`, path: "/essays" });

export default function EssaysPage() {
  return <ArchivePage kind="essay" />;
}
