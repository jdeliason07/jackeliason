import JsonLd from "@/components/JsonLd";
import Stage from "@/components/stage/Stage";
import { profiles, site } from "@/lib/config";
import { getEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ description: site.description, path: "/" });

/** The cover, with the index beneath it. See components/stage/Stage.tsx. */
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
      <Stage view="intro" essays={getEssays()} />
    </>
  );
}
