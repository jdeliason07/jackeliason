import { site } from "./config";
import { populated } from "./content";

/**
 * The index, in groups. A row with a `panel` opens in place, out of its own row; every other row
 * is an ordinary link to a page. Pages with nothing on them yet are left out.
 */

export type IndexEntry = { title: string; href: string; note?: string; hover?: string; panel?: string };
export type IndexGroup = { name: string; lead?: boolean; entries: IndexEntry[] };

export function indexGroups(): IndexGroup[] {
  const has = populated();
  return [
    {
      name: "My life",
      lead: true,
      entries: [
        { title: "Autobiography", href: "/autobiography" },
        { title: "Documentary", href: "/documentary" },
        { title: "Trajectory", href: "/trajectory", note: "Screensaver" },
        { title: "About", href: "/about", note: site.about.label.rest, hover: site.about.label.hover, panel: "about" },
        ...(has.now ? [{ title: "Now", href: "/now" }] : []),
      ],
    },
    {
      name: "Writing",
      entries: [
        { title: "Essays", href: "/essays" },
        ...(has.letters ? [{ title: "Annual letters", href: "/letters" }] : []),
        ...(has.experiments ? [{ title: "Experiments", href: "/experiments" }] : []),
      ],
    },
    {
      name: "Work",
      entries: site.ventures.map((venture) => ({
        title: venture.name,
        href: `/#${venture.slug}`,
        note: venture.label.rest,
        hover: venture.label.hover,
        panel: venture.slug,
      })),
    },
    {
      name: "Tools to use",
      entries: [
        { title: "Daily Matrix", href: "/matrix", note: "Planning board" },
        { title: "Plan your week", href: "/matrix#plan", note: "Guided session" },
      ],
    },
    {
      name: "Elsewhere",
      entries: [...(has.library ? [{ title: "Library", href: "/library" }] : []), { title: "Contact", href: "/contact" }, { title: "Follow", href: "/contact#follow" }],
    },
  ];
}

/** Real places on this site, for "Where next?". */
export const wanderings = (): string[] => [
  ...indexGroups().flatMap((group) => group.entries.map((entry) => entry.href)).filter((href) => !href.startsWith("/contact")),
];
