/**
 * Site configuration: the single source of identity and copy for jackeliason.com.
 * The cover, the venture panels, About, and Trajectory read their words from here.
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

/** One photo on the About timeline. */
export type Photo = {
  /** e.g. "/about/surfing.jpg"; empty shows a frame labelled with `note`. */
  src: string;
  /** What the photo shows, for screen readers. */
  alt: string;
  /** What belongs in the frame while `src` is empty. */
  note: string;
  /** The crop, width / height, e.g. "4 / 5". */
  ratio: string;
  size: "l" | "m" | "s";
};

export type Chapter = { kicker: string; title: string; body: string[]; photos: Photo[] };

export const site = {
  name: "Jack Eliason",

  /** Canonical production domain: apex, https, no trailing slash. */
  url: "https://jackeliason.com",

  /** Where the studio commits what's published (see README.md, "The studio"). */
  repository: { owner: "jdeliason07", name: "jackeliason", branch: "main" },

  /** The default description used by search engines and link previews. */
  description: "Jack Eliason is writing his autobiography and filming his documentary as he goes.",

  /** The opening screen. */
  cover: {
    /** The headline, one entry per line. */
    statement: ["I’m Jack,", "and I just", "love life."],
    /**
     * The photos behind it, one at a time; each visit opens on the next, and a first
     * visit on the first one here. They must be on the
     * About timeline too. `upright` is the part to keep on a phone and `wide` on a computer, as
     * "across down": 0% is the left or top edge. Tall photos work best, with faces in the upper
     * half, because the headline sits over the bottom.
     */
    photos: [
      { src: "/about/marathon.jpg", upright: "50% 0%", wide: "50% 12%" },
      { src: "/about/lake-powell.jpg", upright: "42% 0%", wide: "50% 62%" },
      { src: "/about/race-against-cancers.jpg", upright: "50% 0%", wide: "50% 45%" },
      { src: "/about/slingshot.jpg", upright: "60% 0%", wide: "50% 40%" },
    ],
    /** One line about what this is, in About and on the homepage's share image. */
    line: "I’m writing my autobiography and filming my documentary as I go.",
  },

  /** Above the index, in the page the right-hand column opens. */
  indexHeading: "Index",

  /** The documentary's title page, until there is an episode: one of the photos on the About timeline, and a line. */
  documentary: {
    opening: { photo: "/about/marathon.jpg", line: "I’m filming this as I go." },
  },

  /** Current ventures, in index order. Each opens into its own panel on the homepage. */
  ventures: [
    {
      slug: "korvo",
      name: "Korvo",
      label: { rest: "Artificial Intelligence", hover: "CEO" },
      copy: ["Korvo is an AI receptionist for small businesses: it answers the phone after hours."],
      facts: [
        { term: "Role", detail: "CEO" },
        { term: "Pricing", detail: "Performance-based — no setup fee, no monthly fee" },
      ],
      url: "https://korvo.ai",
      visit: "Visit Korvo",
    },
    {
      slug: "race-against-cancers",
      name: "Race Against Cancers",
      label: { rest: "Nonprofit & Community", hover: "Advisory board" },
      copy: [
        "Race Against Cancers is a 501(c)(3) nonprofit behind a 10K in Provo, Utah: a community run for local families fighting cancer.",
        "100% of every donation goes to those families.",
      ],
      facts: [
        { term: "Role", detail: "Advisory board member" },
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
    { figure: "400+", line: "athletes" },
    { figure: "$20,000+", line: "raised for local families" },
  ] as { figure: string; line: string; date?: string }[],

  /** The line set large beside the Vates wordmark. */
  vatesLine: "For the creators of the world.",

  /** The About panel. */
  about: {
    label: { rest: "Jack Eliason", hover: "Builder & writer" },
    /** The large greeting, set on two lines. */
    name: ["Hey,", "I’m Jack."],
    words: ["CEO of Korvo. Co-founder of Vates. On the advisory board of Race Against Cancers."],
    /**
     * The story under the greeting, told as a timeline that draws itself as you scroll.
     * Each chapter is its words, then its photos, down one side of the line, on every screen.
     *
     * Photos: put the files in public/about/ and set `src`, e.g. "/about/surfing.jpg".
     * Any size works (they're resized for each screen); `ratio` is the frame they're cropped
     * to, width / height. `size` is how large the photo sits: "l", "m" or "s". Mixing
     * sizes within a chapter is what scatters them. While `src` is empty the frame shows
     * what belongs there.
     */
    timeline: [
      {
        kicker: "San Diego",
        title: "Where I’m from.",
        body: ["I was born and raised in San Diego. I grew up surfing and playing rugby."],
        photos: [
          { src: "/about/golf.jpg", alt: "A round of golf in San Diego", note: "Golf", ratio: "4 / 3", size: "l" },
          { src: "/about/slingshot.jpg", alt: "Dressed up in a white Slingshot", note: "Slingshot", ratio: "3 / 4", size: "s" },
        ],
      },
      {
        kicker: "Lake Powell",
        title: "The best place on earth.",
        body: ["Lake Powell is the best place on earth."],
        photos: [
          { src: "/about/lake-powell.jpg", alt: "Wakesurfing under a double rainbow at Lake Powell", note: "Lake Powell", ratio: "3 / 4", size: "l" },
        ],
      },
      {
        kicker: "What I love",
        title: "God. People. Building things.",
        body: ["I love God. I love people. And I love building things."],
        photos: [
          { src: "/about/jeep.jpg", alt: "With friends in an open Jeep", note: "Jeep", ratio: "4 / 3", size: "m" },
          { src: "/about/race-against-cancers.jpg", alt: "The Race Against Cancers team at the finish line", note: "Race Against Cancers", ratio: "4 / 5", size: "m" },
          { src: "/about/vates.jpg", alt: "A Vates bottle: for the creators of the world", note: "Vates", ratio: "3 / 4", size: "s" },
        ],
      },
      {
        kicker: "What I study",
        title: "Philosophy, history, psychology.",
        body: [
          "I’m drawn to philosophy, history, and psychology: how to think, what has already happened, and why people do what they do.",
        ],
        photos: [],
      },
      {
        kicker: "My life’s work",
        title: "Push the limit.",
        body: [
          "My life’s work is to explore my potential by pushing my limits.",
          "The why behind that work is love: for God, for people, and for life.",
        ],
        photos: [
          { src: "/about/marathon.jpg", alt: "After finishing the St. George Marathon", note: "Marathon", ratio: "3 / 4", size: "l" },
          { src: "/about/selfie.jpg", alt: "A laughing selfie", note: "Selfie", ratio: "1 / 1", size: "s" },
        ],
      },
    ] as Chapter[],
    colophon: "An ongoing record. Established 2026.",
  },

  /**
   * Trajectory: the screensaver at /trajectory, and the one that can start by itself on the
   * homepage. Its photos are the ones on the About timeline; these lines
   * drift between them.
   */
  trajectory: {
    caption: "A screensaver I made for myself.",
    intro: [
      "I made myself a screensaver that reminds me of the life I want to live.",
      "Some of these are memories. Others are things I hope to experience someday.",
    ],
    lines: [
      { text: "I just love life.", italic: true },
      { text: "Where next?", italic: true },
      { text: "Long talks. Real adventures." },
      { text: "Push the limit." },
      { text: "6:00 mile" },
      { text: "20 pull-ups" },
      { text: "15-foot backflip" },
    ] as { text: string; italic?: boolean }[],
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
   * Subscribe form, after each piece and on the homepage. It POSTs directly to your newsletter provider and is
   * hidden everywhere while formAction is empty. See README.md.
   */
  newsletter: {
    // TODO: Add your provider's form endpoint, e.g. "https://buttondown.com/api/emails/embed-subscribe/<username>".
    formAction: "",
    // TODO: Add the name the provider expects for the email field, e.g. "email" (Buttondown) or "email_address" (Kit).
    emailFieldName: "",
  },
};

/** Social profiles plus the podcast, when set. Used in the About panel, the footer, Contact, and sameAs. */
export function profiles(): { name: string; url: string }[] {
  return site.podcast ? [...site.social, { name: "Podcast", url: site.podcast }] : site.social;
}

/** The subscribe form renders only when both values are set. */
export function newsletterEnabled(): boolean {
  return Boolean(site.newsletter.formAction && site.newsletter.emailFieldName);
}
