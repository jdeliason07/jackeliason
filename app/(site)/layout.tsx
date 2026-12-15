import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { site } from "@/lib/config";
import { fontVariables } from "@/lib/fonts";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  authors: [{ name: site.name, url: site.url }],
};

export const viewport: Viewport = {
  themeColor: "#155D33",
  colorScheme: "light",
  viewportFit: "cover",
};

/**
 * Runs before the first paint.
 *   "js": the homepage becomes one fixed composition (site.css, "The fixed composition").
 *   "first-entry": the cover plays its entrance on arrival, and stays still when someone
 *     returns to a place further in.
 *   "deep-link": an address like /#korvo opens straight onto its panel, so the cover waits.
 * If the stage never starts (a script failed to load), "js" comes off after 12 seconds so the
 * homepage falls back to one plain, scrolling page. A stage that starts later, before anyone
 * has scrolled, puts it back (components/stage/controller.ts).
 * Also: an empty touch listener, without which iOS Safari never shows :active (tap feedback).
 */
const headScript = `(function(){try{var d=document.documentElement,l=location,s=history.state,e=performance.getEntriesByType("navigation")[0];d.classList.add("js");if(l.pathname==="/"&&!l.hash&&!(e&&e.type==="back_forward")&&!(s&&s.index))d.classList.add("first-entry");if(l.pathname==="/"&&l.hash.length>1)d.classList.add("deep-link");document.addEventListener("touchstart",function(){},{passive:true});setTimeout(function(){var t=document.querySelector(".on-stage");if(t&&!t.classList.contains("is-set"))d.classList.remove("js")},12000)}catch(x){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headScript }} />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
