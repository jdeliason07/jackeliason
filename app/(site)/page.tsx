import EditButton from "@/components/EditButton";
import JsonLd from "@/components/JsonLd";
import Stage from "@/components/stage/Stage";
import { profiles, site } from "@/lib/config";
import { getFullEssays } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ description: site.description, path: "/" });

/** Every essay, with the index a button away. See components/stage/Stage.tsx. */
export default async function Home() {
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
      <Stage view="home" essays={await getFullEssays()} />
      <EditButton />
    </>
  );
}
