import Image from "next/image";
import { SiteNav } from "@/components/PageShell";
import Trajectory from "@/components/trajectory/Trajectory";
import { site } from "@/lib/config";
import { pageMetadata } from "@/lib/metadata";
import { stillPhotos, wallPhotos } from "@/lib/wall-photos";

export const metadata = pageMetadata({
  title: "Trajectory",
  description: site.trajectory.intro.join(" "),
  path: "/trajectory",
});

/** The screensaver: see components/trajectory/wall.ts. */
export default function TrajectoryPage() {
  return (
    <div className="wall">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <SiteNav className="wall-bar" back={{ href: "/", name: "Home" }} />
      <main id="content" tabIndex={-1}>
        <h1 className="wall-title">Trajectory</h1>
        <div className="wall-still">
          <ul className="wall-photos">
            {stillPhotos().map((photo) => (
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
        <Trajectory photos={wallPhotos()} lines={site.trajectory.lines} intro={site.trajectory.intro} />
      </main>
    </div>
  );
}
