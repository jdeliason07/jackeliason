"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Chapter, Photo } from "@/lib/config";

/**
 * The story on About, and the autobiography's opening until it has chapters: chapters along a line that draws itself as the panel scrolls.
 * A chapter's dot lights as the line reaches it, its words rise in, and its photos open and
 * drift at different speeds (smaller photos move more, so they seem to float nearer).
 *
 * Rendered in full on the server; the motion is added once the script runs, and not at
 * all for reduced motion, so without it every chapter simply reads in order.
 */

/** How far each size drifts against the scroll, as a share of its distance from mid-screen. */
const drift: Record<Photo["size"], number> = { l: 0.04, m: 0.08, s: 0.14 };

/** The point on screen, from the top, where the line's tip sits as it draws. */
const READ_LINE = 0.62;

export default function AboutTimeline({ chapters, numbered = true }: { chapters: Chapter[]; numbered?: boolean }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (calm.matches) return;

    const fill = section.querySelector<HTMLElement>(".tl-fill")!;
    const parts = [...section.querySelectorAll<HTMLElement>(".tl-chapter")].map((chapter) => ({
      chapter,
      node: chapter.querySelector<HTMLElement>(".tl-node")!,
      photos: [...chapter.querySelectorAll<HTMLElement>(".tl-photo")].map((photo) => ({
        photo,
        inner: photo.querySelector<HTMLElement>(".tl-frame")!,
        depth: drift[(photo.dataset.size as Photo["size"]) ?? "m"],
      })),
    }));

    section.dataset.motion = "";
    let frame = 0;

    const draw = () => {
      frame = 0;
      const view = innerHeight;
      const box = section.getBoundingClientRect();
      // Nothing to do while the panel is closed or the story is off screen.
      if (box.height === 0 || box.bottom < -view || box.top > view * 2) return;

      const tip = view * READ_LINE;
      const reached = Math.min(1, Math.max(0, (tip - box.top) / box.height));
      fill.style.transform = `scaleY(${reached})`;

      for (const { chapter, node, photos } of parts) {
        const at = chapter.getBoundingClientRect();
        if (at.top < view * 0.86) chapter.classList.add("is-in");
        node.classList.toggle("is-lit", node.getBoundingClientRect().top < tip);
        for (const { photo, inner, depth } of photos) {
          const p = photo.getBoundingClientRect();
          if (p.top < view * 0.92) photo.classList.add("is-in");
          const offset = p.top + p.height / 2 - view / 2;
          inner.style.transform = `translate3d(0, ${(-offset * depth).toFixed(1)}px, 0)`;
        }
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    // The story scrolls inside its panel (or the page, without the stage), so listen for any
    // scroll beneath the window; a panel opening changes what's visible without one.
    const lifetime = new AbortController();
    const { signal } = lifetime;
    addEventListener("scroll", schedule, { capture: true, passive: true, signal });
    addEventListener("resize", schedule, { signal });
    const seen = new IntersectionObserver(schedule, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    for (const { chapter } of parts) seen.observe(chapter);
    const sized = new ResizeObserver(schedule);
    sized.observe(section);
    calm.addEventListener(
      "change",
      () => {
        if (!calm.matches) return;
        lifetime.abort();
        reset();
      },
      { signal },
    );
    schedule();

    function reset() {
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      delete section!.dataset.motion;
      fill.style.transform = "";
      for (const { chapter, node, photos } of parts) {
        chapter.classList.remove("is-in");
        node.classList.remove("is-lit");
        for (const { photo, inner } of photos) {
          photo.classList.remove("is-in");
          inner.style.transform = "";
        }
      }
    }

    return () => {
      lifetime.abort();
      reset();
    };
  }, []);

  return (
    <section className="tl" ref={root} aria-label="My story">
      <div className="tl-rail" aria-hidden="true">
        <span className="tl-fill" />
      </div>
      <ol className="tl-chapters">
        {chapters.map((chapter, i) => (
          <li className="tl-chapter" key={chapter.kicker}>
            <span className="tl-node" aria-hidden="true" />
            <div className="tl-text">
              <p className="tl-kicker">
                {numbered && <span className="tl-no">{String(i + 1).padStart(2, "0")}</span>} {chapter.kicker}
              </p>
              <h2 className="tl-title">{chapter.title}</h2>
              {chapter.body.map((paragraph) => (
                <p className="tl-body" key={paragraph}>
                  {paragraph}
                </p>
              ))}
            </div>
            {chapter.photos.length > 0 && (
              <div className="tl-photos" data-count={chapter.photos.length}>
                {chapter.photos.map((photo) => (
                  <figure
                    className="tl-photo"
                    key={photo.note}
                    data-size={photo.size}
                    style={{ "--ratio": photo.ratio } as CSSProperties}
                  >
                    <div className="tl-frame">
                      {photo.src ? (
                        <Image
                          src={photo.src}
                          alt={photo.alt}
                          fill
                          sizes={photo.size === "l" ? "(min-width: 900px) 34vw, 90vw" : "(min-width: 900px) 22vw, 60vw"}
                        />
                      ) : (
                        <span className="tl-empty" aria-hidden="true">
                          Photo · {photo.note}
                        </span>
                      )}
                    </div>
                  </figure>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
