import { ogAlt, ogContentType, ogSize, trajectoryImage } from "@/lib/og";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogContentType;
export const dynamic = "force-static";

export default function Image() {
  return trajectoryImage();
}
