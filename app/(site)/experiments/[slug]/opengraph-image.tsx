import { slugsOf } from "@/components/works/page";
import { ogAlt, ogContentType, ogSize, workImage } from "@/lib/og";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogContentType;
export const dynamicParams = false;
export const generateStaticParams = () => slugsOf("experiment");

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  return workImage("experiment", (await params).slug);
}
