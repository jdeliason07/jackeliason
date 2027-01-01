import { redirect } from "next/navigation";
import ArchivePage from "@/components/works/ArchivePage";
import { site } from "@/lib/config";
import { populated } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "Annual letters", description: `${site.name}’s letters at the end of each year.`, path: "/letters" });

export default function LettersPage() {
  if (!populated().letters) redirect("/essays");
  return <ArchivePage kind="letter" />;
}
