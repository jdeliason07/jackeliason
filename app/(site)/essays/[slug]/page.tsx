import type { Metadata } from "next";
import { slugsOf, workMetadata, WritingPage } from "@/components/works/page";

/** Every essay is generated at build time; any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("essay");

export async function generateMetadata({ params }: PageProps<"/essays/[slug]">): Promise<Metadata> {
  return workMetadata("essay", (await params).slug);
}

export default async function Page({ params }: PageProps<"/essays/[slug]">) {
  return <WritingPage kind="essay" slug={(await params).slug} />;
}
