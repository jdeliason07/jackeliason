import { Fragment } from "react";
import { site } from "@/lib/config";
import { getWorks, type Work } from "@/lib/content";
import { coverPhotos } from "@/lib/wall-photos";
import { hrefOf, refOf } from "@/lib/works/kinds";
import Resume from "../works/Resume";
import CoverFoot from "./CoverFoot";
import Hop from "./Hop";

const listed = (works: Work[]) => works.map((work) => ({ ref: refOf(work), title: work.title, href: hrefOf(work) }));

/** Each letter moves by itself (hop.ts). Screen readers get the whole sentence. */
function Floating({ line, from }: { line: string; from: number }) {
  let i = from;
  return line.split(" ").map((word, w) => (
    <Fragment key={w}>
      {w > 0 && " "}
      <span className="word">
        {[...word].map((letter) => (
          <span className="float" key={i} style={{ "--i": i++ } as React.CSSProperties}>
            {letter}
          </span>
        ))}
      </span>
    </Fragment>
  ));
}

/**
 * Runs as the page is read, before anything paints: each visit opens on the photo after the last
 * one this browser opened on, and only that one is fetched.
 */
const firstPhoto = `(function(){var s=document.querySelectorAll(".slide[data-src]"),n=0;try{var k="jackeliason:photo";n=(parseInt(localStorage.getItem(k),10)||0)%s.length;if(location.pathname==="/")localStorage.setItem(k,n+1)}catch(x){}var i=s[n];if(!i)return;function on(){i.classList.add("is-on");i.removeAttribute("aria-hidden")}i.srcset=i.dataset.srcset;i.src=i.dataset.src;i.decode?i.decode().then(on,on):on()})()`;

/**
 * The opening screen: one photo, fading into the green, with the greeting over it. The photos and
 * how each is cropped are site.cover.photos in lib/config.ts; slides.ts changes them.
 */
export default function Cover() {
  const { statement } = site.cover;
  const starts = statement.map((_, n) => statement.slice(0, n).join("").length);
  const photos = coverPhotos();
  return (
    <section className="cover" id="cover" aria-labelledby="statement">
      <Hop />
      <div className="slides">
        {photos.map(({ src, srcSet, sizes, alt, style }) => (
          // The address waits in data-src until it's this photo's turn.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} className="slide" data-src={src} data-srcset={srcSet} sizes={sizes} alt={alt} style={style} aria-hidden="true" draggable={false} suppressHydrationWarning />
        ))}
        <script dangerouslySetInnerHTML={{ __html: firstPhoto }} />
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="slide is-on" src={photos[0].src} srcSet={photos[0].srcSet} sizes={photos[0].sizes} alt={photos[0].alt} style={photos[0].style} />
        </noscript>
      </div>
      <p className="cover-name">{site.name}</p>
      <div className="cover-words">
        <h1 className="statement" id="statement" aria-label={statement.join(" ")}>
          {statement.map((words, n) => (
            <span className="statement-line" key={words} aria-hidden="true">
              <Floating line={words} from={starts[n]} />
            </span>
          ))}
        </h1>
        <Resume listed={listed(getWorks("chapter"))} />
        <Resume listed={listed(getWorks("episode"))} />
        <CoverFoot />
      </div>
    </section>
  );
}
