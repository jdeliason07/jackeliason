import { readFileSync } from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import Image, { getImageProps } from "next/image";
import { GlyphIn } from "@/components/Glyphs";
import Trajectory from "@/components/trajectory/Trajectory";
import { site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Trajectory",
  description: `What ${site.name} loves and is aiming for, drifting up and to the right.`,
  path: "/trajectory",
});

const sizes = "(max-aspect-ratio: 1/1) 70vw, 40vw";

/** Every photo on the About timeline, in its own shape: a photo added there joins the wall. */
const photos = site.about.timeline
  .flatMap((chapter) => chapter.photos)
  .filter((photo) => photo.src)
  .map(({ src, alt }) => {
    const { width, height } = imageSize(readFileSync(path.join(process.cwd(), "public", src)));
    return { src, alt, width, height };
  });

const wallPhotos = photos.map((photo) => {
  const { props } = getImageProps({ ...photo, sizes });
  return { src: props.src, srcSet: props.srcSet, sizes: props.sizes, width: photo.width, height: photo.height };
});

/** The wall: see components/trajectory/wall.ts. */
export default function TrajectoryPage() {
  return (
    <div className="wall">
      <header className="nav wall-bar">
        <a className="brand" href="/">
          {site.name}.
        </a>
        <nav aria-label="Primary">
          <ul className="nav-links">
            <li>
              <a className="nav-back" href="/about" aria-label="Back to About">
                <span aria-hidden="true">←</span> <span className="nav-back-name">About</span>
                <span className="nav-back-short">Back</span>
              </a>
            </li>
            <li>
              <a href="/projects">
                Index <GlyphIn />
              </a>
            </li>
          </ul>
        </nav>
      </header>
      <main id="content">
        <h1 className="wall-title">Trajectory</h1>
        <div className="wall-still">
          <ul className="wall-photos">
            {photos.map((photo) => (
              <li key={photo.src}>
                <Image {...photo} alt={photo.alt} sizes="(max-width: 700px) 45vw, 22vw" />
              </li>
            ))}
          </ul>
          <ul className="wall-lines">
            {site.trajectory.lines.map((line) => (
              <li key={line.text} className={line.italic ? "it" : undefined}>
                {line.text}
              </li>
            ))}
          </ul>
        </div>
        <Trajectory photos={wallPhotos} lines={site.trajectory.lines} />
      </main>
    </div>
  );
}
