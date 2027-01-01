import type { Metadata, Viewport } from "next";
import Signals from "@/components/Signals";
import { AUTHOR } from "@/lib/author";
import { site } from "@/lib/config";
import { fontVariables } from "@/lib/fonts";
import "./site.css";
import "./cover.css";
import "./works.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  authors: [{ name: site.name, url: site.url }],
};

export const viewport: Viewport = {
  themeColor: "#0A311D",
  colorScheme: "light",
  viewportFit: "cover",
};

/**
 * Runs before the first paint.
 *   "js": the homepage's index becomes a drawer and its panels full-screen sheets (site.css).
 *   "first-entry": the greeting surfaces on arrival, and is simply there when someone returns.
 *   "save-data": the browser asked for less data, so Trajectory stays still until asked.
 *   "deep-link": an address like /#korvo opens straight onto its panel, so the essays wait.
 *   "is-author": this browser has signed in to the studio, so the Write button is easy to see.
 * If the stage never starts (a script failed to load), "js" comes off after 12 seconds so the
 * homepage falls back to one plain, scrolling page. A stage that starts later puts it back
 * (components/stage/controller.ts).
 * Also: an empty touch listener, without which iOS Safari never shows :active (tap feedback).
 */
const headScript = `(function(){try{var d=document.documentElement,l=location,s=history.state,e=performance.getEntriesByType("navigation")[0];d.classList.add("js");if(navigator.connection&&navigator.connection.saveData)d.classList.add("save-data");try{if(localStorage.getItem("${AUTHOR}")==="1")d.classList.add("is-author")}catch(x){}if(l.pathname==="/"&&!l.hash&&!(e&&e.type==="back_forward")&&!(s&&s.index))d.classList.add("first-entry");if(l.pathname==="/"&&l.hash.length>1)d.classList.add("deep-link");document.addEventListener("touchstart",function(){},{passive:true});setTimeout(function(){var t=document.querySelector(".on-stage");if(t&&!t.classList.contains("is-set"))d.classList.remove("js")},12000)}catch(x){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headScript }} />
      </head>
      <body>
        {children}
        <Signals />
      </body>
    </html>
  );
}
