"use client";

import Image from "next/image";
import { useState } from "react";
import type { Adrift } from "@/lib/wall-photos";
import { GlyphOut } from "../Glyphs";
import IdleSwitch from "../trajectory/IdleSwitch";

/** Where the first thing is along the way when the page opens: on a phone, a tablet, and a wide screen. */
const START = { narrow: 0.37, middle: 0.5, wide: 0.575 };
const along = (start: number, n: number, of: number) => Number(((start - n / of + 1) % 1).toFixed(4));

/**
 * A sample of Trajectory, drifting up and to the right across its own stretch of the cover. The
 * whole of it is a link to the real thing.
 *
 * The things in it keep their places relative to each other and go round together, so the
 * arrangement holds at any moment: paused, with reduced motion, or without the script, it's a
 * still composition (site.css, "The cover").
 */
export default function Preview({ items, caption }: { items: Adrift[]; caption: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="preview" data-paused={paused || undefined}>
      <a className="preview-link" href="/trajectory" data-signal="Trajectory opened" data-signal-to="Cover">
        <span className="preview-field" aria-hidden="true">
          {items.map((item, i) => (
            <span
              key={i}
              className={"photo" in item ? "adrift" : "adrift is-line"}
              style={
                {
                  "--narrow": along(START.narrow, i, items.length),
                  "--middle": along(START.middle, i, items.length),
                  "--wide": along(START.wide, i, items.length),
                  ...("photo" in item && { "--shape": item.photo.width / item.photo.height }),
                } as React.CSSProperties
              }
            >
              <span className="float" data-heavy="">
                {"photo" in item ? (
                  <Image src={item.photo.src} alt="" width={item.photo.width} height={item.photo.height} sizes="(min-width: 900px) 20vw, 40vw" loading={i < 4 ? "eager" : "lazy"} draggable={false} />
                ) : (
                  item.line
                )}
              </span>
            </span>
          ))}
        </span>
        <span className="preview-caption">
          <span className="preview-name">
            Trajectory <GlyphOut />
          </span>
          <span className="preview-about">{caption}</span>
        </span>
      </a>
      <div className="preview-controls needs-js">
        <button type="button" className="small-control needs-motion" onClick={() => setPaused(!paused)} aria-label={paused ? "Play the photos" : "Pause the photos"}>
          {paused ? "Play" : "Pause"}
        </button>
        <IdleSwitch />
      </div>
    </div>
  );
}
