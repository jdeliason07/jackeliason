import { readFileSync } from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import { getImageProps } from "next/image";
import { site } from "./config";

/**
 * Trajectory's photos: every one on the About timeline, in its own shape, so a photo added there
 * joins the wall. Only photos already published on this site.
 */
export type StillPhoto = { src: string; alt: string; width: number; height: number };

let photos: StillPhoto[] | undefined;
export const stillPhotos = (): StillPhoto[] =>
  (photos ??= site.about.timeline
    .flatMap((chapter) => chapter.photos)
    .filter((photo) => photo.src)
    .map(({ src, alt }) => {
      const { width, height } = imageSize(readFileSync(path.join(process.cwd(), "public", src)));
      return { src, alt, width, height };
    }));

/** The same photos as the moving wall wants them. */
export const wallPhotos = () =>
  stillPhotos().map((photo) => {
    const { props } = getImageProps({ ...photo, sizes: "(max-aspect-ratio: 1/1) 70vw, 40vw" });
    return { src: props.src, srcSet: props.srcSet, sizes: props.sizes, width: photo.width, height: photo.height };
  });

/** The cover's photos, sized for a screenful, each with its crop on an upright and a wide screen. */
export const coverPhotos = () =>
  site.cover.photos.map(({ src, upright, wide }) => {
    const photo = stillPhotos().find((candidate) => candidate.src === src);
    if (!photo) throw new Error(`site.cover.photos: ${src} isn't one of the About timeline's photos (lib/config.ts)`);
    const { props } = getImageProps({ ...photo, sizes: "(min-aspect-ratio: 1/1) 67vw, 140vw" });
    return { src: props.src, srcSet: props.srcSet, sizes: props.sizes, alt: photo.alt, style: { "--upright": upright, "--wide": wide } as React.CSSProperties };
  });
