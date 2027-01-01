import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import Stage from "@/components/stage/Stage";
import Screensaver from "@/components/trajectory/Screensaver";
import { profiles, site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";
import { wallPhotos } from "@/lib/wall-photos";

export const metadata = pageMetadata({ description: site.description, path: "/" });

/** The cover, the latest of each series, and the essays, with the index a button away. See components/stage/Stage.tsx. */
export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: site.name,
          url: site.url,
          ...(site.email && { email: `mailto:${site.email}` }),
          sameAs: profiles().map((link) => link.url),
        }}
      />
      <Stage view="home" />
      <Screensaver photos={wallPhotos()} lines={site.trajectory.lines} />
      <EditButton />
    </>
  );
}
