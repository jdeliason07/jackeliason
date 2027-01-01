import { track } from "@vercel/analytics";

/**
 * The few things worth counting, through the analytics already on the site. Names and public
 * addresses only: nothing a visitor types, and nothing from the studio.
 *
 * "Episode play requested" means someone pressed play, not that they watched.
 */
export type Signal =
  | "Trajectory opened"
  | "Chapter read"
  | "Episode play requested"
  | "Related work opened"
  | "Follow link opened"
  | "Korvo visited";

export function signal(name: Signal, detail: Record<string, string> = {}): void {
  try {
    track(name, detail);
  } catch {
    // Counting never gets in the way.
  }
}
