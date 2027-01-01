import type { Metadata } from "next";
import { slugsOf, workMetadata, WritingPage } from "@/components/works/page";

/** Every letter is generated at build time; any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("letter");

export async function generateMetadata({ params }: PageProps<"/letters/[slug]">): Promise<Metadata> {
  return workMetadata("letter", (await params).slug);
}

export default async function Page({ params }: PageProps<"/letters/[slug]">) {
  return <WritingPage kind="letter" slug={(await params).slug} />;
}
