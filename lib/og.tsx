import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { site } from "./config";
import { getWork } from "./content";
import type { Kind } from "./works/kinds";
import { lifeLabel } from "./works/when";

/**
 * The preview images, used by every opengraph-image route. A chapter is a page of the book, an
 * episode is its own still, Trajectory is a few of its photos, and everything else is type on
 * the site's green. Fonts load from assets/fonts (Satori reads TTF, OTF, or WOFF; not WOFF2).
 */

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";
export const ogAlt = site.name;

const GREEN = "#155D33";
const INK = "#0F3A22";
const PAPER = "#FDFCF9";

const fontFile = (name: string) => readFile(path.join(process.cwd(), "assets/fonts", name));
const domain = new URL(site.url).host;

/** Smaller type for longer titles; anything longer still wraps and is clamped. */
function titleSize(title: string): number {
  if (title.length <= 20) return 96;
  if (title.length <= 45) return 80;
  if (title.length <= 80) return 64;
  return 54;
}

async function render(content: ReactNode) {
  const [newsreader, inter] = await Promise.all([fontFile("Newsreader-Regular.woff"), fontFile("Inter-Regular.woff")]);
  return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%" }}>{content}</div>, {
    ...ogSize,
    fonts: [
      { name: "Newsreader", data: newsreader, weight: 400, style: "normal" },
      { name: "Inter", data: inter, weight: 400, style: "normal" },
    ],
  });
}

/** A photo from public/, in a form Satori can draw; null for formats it can't. */
async function picture(src: string): Promise<string | null> {
  const type = /\.jpe?g$/i.test(src) ? "image/jpeg" : /\.png$/i.test(src) ? "image/png" : null;
  if (!type) return null;
  const bytes = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", src));
  return `data:${type};base64,${bytes.toString("base64")}`;
}

function Words({ title, above, below, ink, quiet }: { title: string; above?: string; below?: string; ink: string; quiet: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%" }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {above && <div style={{ fontFamily: "Inter", fontSize: 28, color: quiet, marginBottom: 28 }}>{above}</div>}
        <div
          style={{
            display: "block",
            fontFamily: "Newsreader",
            fontSize: titleSize(title),
            lineHeight: 1.12,
            letterSpacing: "-0.01em",
            color: ink,
            maxHeight: above ? 320 : 380,
            overflow: "hidden",
            lineClamp: above ? 4 : 5,
          }}
        >
          {title}
        </div>
      </div>
      <div style={{ display: "flex", fontFamily: "Inter", fontSize: 28, color: quiet }}>{below ?? `${site.name}, ${domain}`}</div>
    </div>
  );
}

const onGreen = (words: ReactNode) => (
  <div style={{ display: "flex", width: "100%", height: "100%", padding: "88px 96px", backgroundColor: GREEN }}>{words}</div>
);

/** Type on green. */
export const ogImage = ({ title, above, below }: { title: string; above?: string; below?: string }) =>
  render(onGreen(<Words title={title} above={above} below={below} ink="#fff" quiet="rgba(255,255,255,0.78)" />));

/** The preview for one published work, in the look of its series. */
export async function workImage(kind: Kind, slug: string) {
  const work = getWork(kind, slug) ?? notFound();

  if (kind === "chapter") {
    const above = [`Chapter ${work.number}`, lifeLabel(work)].filter(Boolean).join(", ");
    return render(
      <div style={{ display: "flex", width: "100%", height: "100%", padding: "52px 84px 0", backgroundColor: GREEN }}>
        <div style={{ display: "flex", width: "100%", height: "100%", padding: "64px 80px 56px", backgroundColor: PAPER }}>
          <Words title={work.title} above={above} ink={INK} quiet="#4B6355" />
        </div>
      </div>,
    );
  }

  const still = kind === "episode" && work.poster ? await picture(work.poster) : null;
  if (still) {
    return render(
      <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", backgroundColor: "#06170D" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={still} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }} />
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            padding: "72px 84px",
            backgroundImage: "linear-gradient(90deg, rgba(4,16,9,0.9), rgba(4,16,9,0.55) 55%, rgba(4,16,9,0.15))",
          }}
        >
          <Words title={work.title} above={`Documentary, episode ${work.number}`} ink="#fff" quiet="rgba(255,255,255,0.85)" />
        </div>
      </div>,
    );
  }

  return ogImage({ title: work.title, above: kind === "episode" ? `Documentary, episode ${work.number}` : work.date });
}

/** Trajectory: a few of its photos, adrift. */
export async function trajectoryImage() {
  const photos = ["/about/lake-powell.jpg", "/about/jeep.jpg", "/about/marathon.jpg"];
  const places = [
    { left: 820, top: 190, width: 330, height: 440 },
    { left: 560, top: -40, width: 400, height: 300 },
    { left: 524, top: 330, width: 250, height: 340 },
  ];
  const drawn = await Promise.all(photos.map(picture));
  return render(
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", padding: "88px 84px", backgroundColor: GREEN }}>
      {[1, 2, 0].map((i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photos[i]} src={drawn[i]!} alt="" width={places[i].width} height={places[i].height} style={{ position: "absolute", left: places[i].left, top: places[i].top, objectFit: "cover", borderRadius: 4 }} />
      ))}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", width: 420, height: "100%" }}>
        <div style={{ fontFamily: "Newsreader", fontSize: 84, color: "#fff", letterSpacing: "-0.02em" }}>Trajectory</div>
        <div style={{ fontFamily: "Inter", fontSize: 28, lineHeight: 1.4, color: "rgba(255,255,255,0.85)", marginTop: 16, width: 360 }}>
          {site.trajectory.caption}
        </div>
      </div>
    </div>,
  );
}
