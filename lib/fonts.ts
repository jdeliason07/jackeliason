import { Anton, IBM_Plex_Mono, Instrument_Serif, Newsreader, Space_Grotesk } from "next/font/google";

/**
 * The site's type, loaded once in the root layout (app/(site)/layout.tsx) as CSS variables
 * that app/(site)/site.css names in --sans, --serif, and --mono.
 *   Space Grotesk: names, headings, the index.
 *   Newsreader: reading text.
 *   IBM Plex Mono: labels, dates, and small print.
 *   Instrument Serif and Anton: one line each, on the Vates and Race Against Cancers panels.
 */
export const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-space-grotesk",
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
});

export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  preload: false,
  variable: "--font-instrument-serif",
});

export const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  preload: false,
  variable: "--font-anton",
});

export const fontVariables = [spaceGrotesk, newsreader, plexMono, instrumentSerif, anton]
  .map((font) => font.variable)
  .join(" ");
