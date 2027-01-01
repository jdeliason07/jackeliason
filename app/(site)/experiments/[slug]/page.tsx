import type { Metadata } from "next";
import { slugsOf, workMetadata, WritingPage } from "@/components/works/page";

/** Every experiment is generated at build time; any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("experiment");

export async function generateMetadata({ params }: PageProps<"/experiments/[slug]">): Promise<Metadata> {
  return workMetadata("experiment", (await params).slug);
}

export default async function Page({ params }: PageProps<"/experiments/[slug]">) {
  return <WritingPage kind="experiment" slug={(await params).slug} />;
}
