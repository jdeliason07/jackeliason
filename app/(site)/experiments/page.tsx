import { redirect } from "next/navigation";
import ArchivePage from "@/components/works/ArchivePage";
import { site } from "@/lib/config";
import { populated } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "Experiments", description: `Questions ${site.name} has tested, and what happened.`, path: "/experiments" });

export default function ExperimentsPage() {
  if (!populated().experiments) redirect("/essays");
  return <ArchivePage kind="experiment" />;
}
