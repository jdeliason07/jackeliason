/**
 * Site configuration: the single source of identity and copy for jackeliason.com.
 * Every word on the homepage (the cover, the index, and each panel) comes from here.
 *
 * Every value that still needs your input is marked with "TODO:".
 * Search the project for "TODO:" to find them all. Production builds
 * print a warning for each one that is still unreplaced.
 */

const placeholderText = new Set<string>();

/**
 * Marks text that shipped with the template. Replace the whole call with a
 * plain string, e.g. `description: "Your sentence."`, and the build warning
 * for that value disappears.
 */
export function placeholder(text: string): string {
  placeholderText.add(text);
  return text;
}

export function isPlaceholder(value: string): boolean {
  return placeholderText.has(value);
}

/** Two short labels that roll over each other when an index row is hovered: what it is, then your part in it. */
type Label = { rest: string; hover: string };
type Fact = { term: string; detail: string };

export type Venture = {
  /** The panel's address: /#slug. */
  slug: "korvo" | "race-against-cancers" | "vates";
  name: string;
  label: Label;
  /** The panel's text, one paragraph per entry. */
  copy: string[];
  facts: Fact[];
  url: string;
  /** The button to the venture's site. */
  visit: string;
};

export const site = {
  name: "Jack Eliason",

  /** Canonical production domain: apex, https, no trailing slash. */
  url: "https://jackeliason.com",

  /** Where the in-site editor commits essays (see README.md, "Writing from the site"). */
  repository: { owner: "jdeliason07", name: "jackeliason", branch: "main" },

  /** The default description used by search engines and link previews. */
  description: "Essays and ventures by Jack Eliason: Korvo AI, Race Against Cancers, and Vates.",

  /** The homepage cover. */
  cover: {
    /** Set vertically along the left edge on wide screens. */
    spine: "Essays and ventures — 2026 / present",
    /** The headline, one entry per line. Keep each line short: the lines are set very large. */
    statement: ["I’m Jack.", "I build things,", "and write."],
    /** Beneath the headline: your name, then one line. */
    foot: "Founder of Korvo and Race Against Cancers. Co-founder of Vates.",
  },

  /** Above the index rows. */
  indexHeading: "Index of the work so far",

  /** Current ventures, in index order. Each opens into its own panel on the homepage. */
  ventures: [
    {
      slug: "korvo",
      name: "Korvo AI",
      label: { rest: "Artificial Intelligence", hover: "Founder" },
      copy: ["Korvo is an AI receptionist for small businesses: it answers the phone after hours."],
      facts: [
        { term: "Role", detail: "Founder" },
        { term: "Pricing", detail: "Performance-based — no setup fee, no monthly fee" },
      ],
      url: "https://korvo.ai",
      visit: "Visit Korvo",
    },
    {
      slug: "race-against-cancers",
      name: "Race Against Cancers",
      label: { rest: "Nonprofit & Community", hover: "Founder" },
      copy: [
        "Race Against Cancers is a 501(c)(3) nonprofit behind a 10K in Provo, Utah: a community run for local families fighting cancer.",
        "100% of every donation goes to those families.",
      ],
      facts: [
        { term: "Role", detail: "Founder" },
        { term: "Status", detail: "501(c)(3) nonprofit" },
      ],
      url: "https://raceagainstcancers.org",
      visit: "Visit Race Against Cancers",
    },
    {
      slug: "vates",
      name: "Vates",
      label: { rest: "Media & Consumer Brand", hover: "Co-founder" },
      copy: [
        "Vates is a media company for people on the fence about chasing their dream.",
        "Its first piece is No. 01, a glass bottle.",
      ],
      facts: [
        { term: "Role", detail: "Co-founder" },
        { term: "Product", detail: "No. 01 glass bottle — $49" },
      ],
      url: "https://vates.store",
      visit: "Visit Vates",
    },
  ] satisfies Venture[],

  /** The three figures across the Race Against Cancers panel: a big number, then a small line. */
  raceFigures: [
    { figure: "Nov 7", line: "2026, the first 10K", date: "2026-11-07" },
    { figure: "102", line: "athletes" },
    { figure: "100%", line: "of every donation to local families" },
  ] as { figure: string; line: string; date?: string }[],

  /** The line set large beside the Vates wordmark. */
  vatesLine: "For the creators of the world.",

  /** The Essays panel. */
  essays: {
    label: "Writing & Reflections",
    intro: "Essays are the permanent record. Everything else is a snapshot of the present.",
  },

  /** The About panel. */
  about: {
    label: { rest: "Jack Eliason", hover: "Founder & writer" },
    /** The large name, set on two lines. */
    name: ["I’m Jack", "Eliason."],
    words: [
      "Founder of Korvo AI and Race Against Cancers. Co-founder of Vates.",
      "This website is where I keep my essays and the record of what I’m building. The essays are permanent; everything else is a snapshot of the present.",
    ],
    colophon: "An ongoing record. Established 2026.",
  },

  // TODO: Add the address shown as "Email" in the About panel and the footer. While empty, the link is omitted.
  email: "",

  /** X handle used for link previews (twitter:site and twitter:creator). */
  xHandle: "@jack_d_eliason",

  /** Shown in the About panel and the footer, with rel="me", in this order. */
  social: [
    { name: "Instagram", url: "https://www.instagram.com/jack.d.eliason" },
    { name: "YouTube", url: "https://www.youtube.com/@jack.d.eliason" },
    { name: "TikTok", url: "https://www.tiktok.com/@jack.d.eliason" },
    { name: "X", url: "https://x.com/jack_d_eliason" },
    { name: "Threads", url: "https://www.threads.com/@jack.d.eliason" },
    { name: "LinkedIn", url: "https://www.linkedin.com/in/jack-eliason" },
  ],

  // TODO: Add your podcast URL. The "Podcast" link stays hidden while this is empty.
  podcast: "",

  /**
   * Subscribe form, under each essay. It POSTs directly to your newsletter provider and is
   * hidden everywhere while formAction is empty. See README.md.
   */
  newsletter: {
    // TODO: Add your provider's form endpoint, e.g. "https://buttondown.com/api/emails/embed-subscribe/<username>".
    formAction: "",
    // TODO: Add the name the provider expects for the email field, e.g. "email" (Buttondown) or "email_address" (Kit).
    emailFieldName: "",
  },
};

/** Pages of this site listed in the About panel, after the ventures. */
export const pages = [
  { href: "/essays", name: "Essays" },
  { href: "/now", name: "Now" },
  { href: "/library", name: "Library" },
  { href: "/meros", name: "Meros" },
];

/** Social profiles plus the podcast, when set. Used in the About panel, the footer, and sameAs. */
export function profiles(): { name: string; url: string }[] {
  return site.podcast
    ? [...site.social, { name: "Podcast", url: site.podcast }]
    : site.social;
}

/** The subscribe form renders only when both values are set. */
export function newsletterEnabled(): boolean {
  return Boolean(site.newsletter.formAction && site.newsletter.emailFieldName);
}
