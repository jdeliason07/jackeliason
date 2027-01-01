# jackeliason.com

Jack Eliason's site: an autobiography written and a documentary filmed as he goes, his essays, a screensaver called Trajectory, and the things he's building.

Next.js (App Router), TypeScript, and plain CSS. Every page is generated at build time from Markdown in `content/`. There is no database or CMS: each work is one file in the repository, written in an editor or in the site's own studio at `/write`.

**This repository is public.** Anything committed to it can be read by anyone, including files marked as drafts, and stays in its history. Keep unpublished writing on your own device.

## Local development

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev        # http://localhost:3000, drafts visible
npm run build      # production build; validates all content
npm run start      # serve the production build
npm test           # ordering, links, publication, the studio, the screensaver's rules
npm run typecheck
npm run lint
```

```
app/(site)/          the site's routes, root layout, and styles (site.css, cover.css, works.css)
app/                 rss.xml, feed.xml, sitemap, robots, icons, studio API, global 404
components/cover/    the opening screen: the photos (slides.ts) and the greeting whose letters hop (hop.ts)
components/stage/    the homepage, the index, and the panels, and the script that drives them (controller.ts)
components/trajectory/  the wall (wall.ts), its page, and the homepage's screensaver
components/works/    the page of each kind of work, shared with the studio's preview
components/studio/   the studio at /write
content/             what's published: one Markdown file per work, plus now.md and library.md
templates/           examples to copy; never published
lib/config.ts        identity, cover, ventures, About, Trajectory, links, newsletter: edit this, not components
lib/content.ts       loads and validates content
lib/works/           the rules for each kind of work, and the orders and links between them
```

## What can be published

| Kind | File | Address |
|---|---|---|
| Chapter | `content/chapters/<slug>.md` | `/autobiography/<slug>` |
| Episode | `content/episodes/<slug>.md` | `/documentary/<slug>` |
| Essay | `content/essays/<slug>.md` | `/essays/<slug>` |
| Annual letter | `content/letters/<slug>.md` | `/letters/<slug>` |
| Experiment | `content/experiments/<slug>.md` | `/experiments/<slug>` |
| Now | `content/now.md` | `/now` |
| Library | `content/library.md` | `/library` |

The filename is the address: lowercase letters, numbers, and hyphens. It never changes once published, whatever happens to the title or the order.

Copy the matching file from `templates/` to start; each one lists every field it can have. Commit to `main` and Vercel deploys it. Nothing else needs registering: a work appears on the homepage, its series or archive, the timeline, the pages it's linked to, the feeds, the sitemap, and gets its own preview image. Until the first chapter and the first episode, their pages show a title page made from the About photos. Annual letters, Experiments, Now, and Library stay out of the index until they have something in them, and their addresses lead somewhere useful meanwhile.

**Three orders.** A chapter's or episode's `number` is where it falls in the telling: contents, previous, and next. If it should be read somewhere other than its number, add `order` (`order: 2.5` falls between 2 and 3). `date` is when it was published, and decides what's "latest". `happened` is when it was lived (`"2026"`, `"2026-07"`, or `"2026-07-14"`, with `until`, `approximate: true`, or your own words in `period`), and places it on the timeline.

**Links between works.** Write a link once, on either side, and it shows on both pages: `related: ["episode/first-light"]`. Use `sameMoment` instead when both tell the same event, and the timeline keeps them together. A link to a draft stays hidden until the draft is published.

**Postscripts.** To add something later without touching the original, put a marker on its own line after the text, then the note: `<!-- postscript 2031-05-02 -->`.

**Transcripts.** An episode's transcript goes after its notes, under `<!-- transcript -->` on its own line.

**Film.** `youtube` takes a link or an id. Nothing loads from YouTube until someone presses play. For a file hosted elsewhere, use `video` with an https link to an mp4, and `captions` with a `.vtt` in `public/`. Keep video files out of this repository.

**Writing.** Start sections at `##`; the title is already the page's heading. Supported: headings, emphasis, links, block quotes, lists, horizontal rules (`---`), code blocks, tables, and footnotes (`[^1]`). Raw HTML is not rendered.

**Images.** Put them in `public/` beside the address they belong to, e.g. `public/autobiography/<slug>/photo.jpg`, and name them by filename. Words in quotes become a caption:

```markdown
![What the photo shows](photo.jpg "The caption")
```

**Validation.** The build stops with a message naming the file and the field if something's wrong: a missing or misspelled field, a date that isn't real, a number used twice, a link to nothing, a file that isn't there. There is no scheduled publishing: a work goes live on the next deploy, whatever its date.

**Drafts.** `draft: true` keeps a file off the live site: no page, no preview image, and nothing in any list, link, feed, or sitemap. In `npm run dev` drafts show, with a label. It does not make the file private.

## The studio

`/write` opens the studio, as does the small **+** at the foot of most pages. Once you've signed in on a device, that **+** becomes a **Write** (or **Edit**) button that stays in the corner there, and the index has one too. Visitors never see those; signing out puts them away. The studio asks for a password, then shows only the fields the format needs.

- **Preview** builds the real page in your browser. Nothing is sent anywhere.
- **Save privately on this device** keeps a draft in this browser only. It doesn't follow you to another device, and clearing the browser's data deletes it. Export and restore are under "Drafts on this device".
- **Publish** commits the work to `main` through the GitHub API. It's public from then on, and live about a minute later.
- **Photos** are resized and lose their metadata, location included, before they're added to the repository. They're public as soon as they're added.

Everything is checked by the build's own rules before it's saved, so the studio can't commit something that would break a deploy. If a work changed since you opened it, the save is refused rather than overwriting the newer version.

### Setup (once)

1. **A GitHub token.** GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**. Repository access: **Only select repositories** → `jackeliason`. Permissions: **Contents: Read and write** (nothing else). Copy the token.
2. **Vercel.** Project → **Settings** → **Environment Variables**, for Production:
   - `EDITOR_PASSWORD`: a long passphrase only you know. It is checked on the server and never sent to the browser.
   - `GITHUB_TOKEN`: the token from step 1.
3. **Redeploy** (Deployments → the latest → Redeploy) so the settings take effect.

Until both are set, the password prompt explains what's missing. Changing `EDITOR_PASSWORD` signs out every session. A session lasts 12 hours.

Publishing works only from the production deployment. Preview deployments and local development can open the studio but not publish. To work on publishing itself, use the stand-in for GitHub, which keeps everything in memory:

```bash
npx tsx tests/github.ts 4600
```

```bash
EDITOR_PASSWORD=test GITHUB_TOKEN=test GITHUB_API_URL=http://localhost:4600 npm run dev
```

## Trajectory

`/trajectory` is a wall of photos and lines drifting up and to the right. It uses every photo on the About timeline, so adding one there adds it here. Its lines and its introduction are in `site.trajectory` in `lib/config.ts`. Speed, size, spacing, and how often one comes forward are the numbers at the top of `components/trajectory/wall.ts`.

"Start when idle" turns the homepage into Trajectory after 75 seconds without a touch, on that device only. It's off until someone turns it on. The rules for when it may start are in `lib/idle.ts`.

With reduced motion, without JavaScript, or when the browser asks to save data, it's a still page of the same photos and lines.

## The planning session

`/plan` is a guided planning session anyone can use, for a week, month, quarter, or year. It's plain HTML, CSS, and JavaScript in `public/plan`, with no server behind it: each visitor's plans live in their own browser, and the page's security policy only lets it talk to this site. Nothing of Jack's is in it.

- `page.js` is the page and what it saves. `plan.js` and `weekly.js` are the session's screens.
- The words and timings are in `planning-cues.mjs`, `short-plan.js`, and `plan-logic.js`. Every spoken line is a recording in `voice/`, listed in `voice/lines.json`. If you change a line, it needs a new recording; `npm test` says which are missing.
- `scripts/plan-energy.py` composed the energy track.

## Identity, ventures, and links

Everything about identity lives in `lib/config.ts`: name, description, email, ventures, social links, X handle, podcast, and newsletter. Components read from it; you should never need to edit a component to change who the site is about.

**The homepage** opens on one photo, fading into the green, with the greeting over it (`cover.statement`, one entry per line). Below are the latest chapter and episode once there are any, the start of the latest essay, a list of earlier ones, and the ways to follow. Touch the greeting and its letters hop.

**The cover's photos** are `cover.photos`. Each holds for ten seconds, then fades to the next, and each visit opens on a different one. To add one, put it on the About timeline first, then list it here with the part to keep on an upright screen and on a wide one. Tall, outdoor photos with faces in the upper half work best. Three to five is plenty.

**The index** is the word in the top right corner, which slides the view over to `/projects` and then reads "Home". Its rows come from `lib/index-entries.ts`. A venture or About opens a full-screen panel in place and updates the address (`/#korvo`, `/#race-against-cancers`, `/#vates`, `/about`); every other row is an ordinary link. Escape or **Close** returns to the index, and Escape again closes it.

A venture's `label` is the note beside its name in the index (`rest`, swapping to `hover` on hover), `copy` is the panel's paragraphs, and `facts` the term/detail rows. The wordmarks and drawings in each panel are SVG in `components/stage/`; a new venture needs its own panel there.

**The About story** (`about.timeline`) is a run of chapters along a line that draws itself as the panel scrolls. Put photos in `public/about/` and set each one's `src`; any size works, since they're resized for each screen. `ratio` is the crop (width / height) and `size` (`"l"`, `"m"`, `"s"`) how large it sits. The same story opens the autobiography until it has chapters.

**Colour.** The ground is a deep forest green (#0A311D), `--green` and its variants at the top of `app/(site)/site.css`. `--grain` is the fine texture over it, `--sun` is the yellow of the play button and anything switched on, and `--paper` the sheets. Each venture panel sets its own background there too.

Values still needing your input are marked `TODO:`. `npm run build` prints a warning listing each one; it does not fail.

## Newsletter

The subscribe form is a plain HTML form that posts directly to your provider: no script, no iframe. It appears after each piece, on the homepage, in the footer, and on Contact, and nowhere until configured. Without it, the feeds and social links still work: `/feed.xml` carries everything new, and `/rss.xml` only the essays.

Choose a provider that accepts a plain form post, then set two values in `lib/config.ts`:

| Provider | `formAction` | `emailFieldName` |
|---|---|---|
| Buttondown | `https://buttondown.com/api/emails/embed-subscribe/<username>` | `email` |
| Kit | `https://app.kit.com/forms/<form-id>/subscriptions` | `email_address` |

Copy the exact action URL from your provider's "embed form" or "HTML form" code; providers change these paths occasionally.

## Analytics

Vercel Web Analytics is installed (`@vercel/analytics`). It is cookieless, so no cookie banner is needed. Besides page views it counts a few clicks (`lib/signals.ts`): Trajectory opened, a chapter read to the end, play pressed on an episode, a related work opened, a follow link opened, and Korvo visited. Custom events need a Vercel plan that includes them; without one they are ignored. The studio is never counted. It collects nothing until you enable it: Vercel dashboard → the project → **Analytics** → **Enable**. It only runs on Vercel deployments, never in development.

## Deployment

The site needs no Vercel configuration: no build settings or `vercel.json`, and no environment variables except the two [the studio](#the-studio) uses.

### First-time setup

From the project folder:

```bash
# 1. Git (skip if the folder is already a repository on branch main)
git init -b main
git add -A
git commit -m "Initial site"

# 2. GitHub: create a private repository and push
gh auth login
gh repo create jackeliason.com --private --source=. --remote=origin --push

# 3. Vercel: import the repository (dashboard), or with the CLI:
npm install --global vercel
vercel login
vercel link --yes          # creates the Vercel project
vercel git connect         # links the GitHub repository for automatic deploys
vercel --prod              # first production deploy
```

Or import from the dashboard: [vercel.com/new](https://vercel.com/new) → **Import** the `jackeliason.com` repository → **Deploy**. Vercel detects Next.js; keep every default.

### Production branch

Vercel → project → **Settings** → **Git**: the production branch should be `main`. Every push to `main` deploys to production; pushes to other branches get preview URLs.

### Domain

1. Vercel → project → **Settings** → **Domains** → add `jackeliason.com`.
2. Add `www.jackeliason.com` as well and choose **Redirect to `jackeliason.com`** (permanent, 308). The apex is primary and canonical.
3. At your domain registrar, create the DNS records Vercel displays for each domain (an `A` record for the apex, a `CNAME` for `www`). Use the exact values Vercel shows; they can change.
4. Wait for both domains to show **Valid Configuration**. Vercel issues HTTPS certificates automatically.

### Confirming automatic deploys

Push any commit to `main`, then open Vercel → project → **Deployments**. A new production deployment should appear within seconds, built from that commit, and https://jackeliason.com should reflect the change once it finishes.
