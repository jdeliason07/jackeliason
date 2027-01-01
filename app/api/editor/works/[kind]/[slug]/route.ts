import { failed, GitHubError, listFiles, readBytes, readFile, writeFile } from "@/lib/editor/github";
import { fromThisSite, signedIn } from "@/lib/editor/session";
import { compose, leansOn, open, placeOf, readInput, type Place } from "@/lib/editor/works";
import { ImageError, renderMarkdown } from "@/lib/markdown";
import { joinBody } from "@/lib/works/body";
import { fromFile } from "@/lib/works/file";
import { hrefOf, kinds } from "@/lib/works/kinds";
import type { Fields } from "@/lib/works/rules";

const MAX_LENGTH = 600_000; // characters: a very long chapter, with its transcript

/** One work, with the sha that a save must quote back. */
export async function GET(_request: Request, { params }: RouteContext<"/api/editor/works/[kind]/[slug]">) {
  if (!(await signedIn())) return Response.json({ error: "Sign in first." }, { status: 401 });
  const { kind, slug } = await params;
  const place = placeOf(kind, slug);
  if (!place) return Response.json({ error: "There’s no such address." }, { status: 400 });
  try {
    const found = await readFile(place.file);
    if (!found) return Response.json({ error: "There’s nothing at that address yet." }, { status: 404 });
    return Response.json({ slug, sha: found.sha, ...open(place, found.text) });
  } catch (error) {
    return failed(error);
  }
}

/** What only the repository can say: links that lead nowhere, missing files, and numbers already taken. */
async function checkAgainstRepository(place: Place, fields: Fields, body: string): Promise<string[]> {
  if (place.format === "now") return [];
  const { works, files } = leansOn(fields);
  const problems = (
    await Promise.all([
      ...works.map(async ({ ref, file }) => ((await readFile(file)) ? "" : `"${ref}" isn’t published, so it can’t be linked to yet`)),
      ...files.map(async (file) => ((await readBytes(file)) ? "" : `${file.slice("public".length)} isn’t in the repository. Add it first.`)),
    ])
  ).filter(Boolean);

  if (fields.number !== undefined) {
    const kind = place.format;
    const others = (await listFiles(`content/${kinds[kind].folder}`)).filter((file) => file.path !== place.file);
    const taken = await Promise.all(
      others.map(async (file) => {
        const found = await readFile(file.path);
        const other = found && fromFile(kind, found.text).fields;
        return other && other.number === fields.number && (other.season ?? 0) === (fields.season ?? 0) ? other.title : "";
      }),
    );
    const clash = taken.find(Boolean);
    if (clash) problems.push(`${kinds[kind].one} ${fields.number} is already “${clash}”`);
  }

  try {
    await renderMarkdown(body, {
      source: place.file,
      assetBase: hrefOf({ kind: place.format, slug: place.slug }),
      readImage: (pathname) => readBytes(`public${pathname}`),
    });
  } catch (error) {
    if (!(error instanceof ImageError)) throw error;
    problems.push(...error.problems);
  }
  return problems;
}

/**
 * Publish a work: create it (no sha), or update it (with the sha it was opened at). Everything
 * is checked by the build's own rules first, against the repository as it is now, so a save can
 * never break a deploy. There is no way to save a draft here: the repository is public, so
 * unpublished writing stays in the browser (lib/drafts.ts).
 */
export async function PUT(request: Request, { params }: RouteContext<"/api/editor/works/[kind]/[slug]">) {
  if (!fromThisSite(request)) return Response.json({ error: "Not allowed." }, { status: 403 });
  if (!(await signedIn())) return Response.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  const { kind, slug } = await params;
  const place = placeOf(kind, slug);
  if (!place) return Response.json({ error: "The address can use lowercase letters, numbers, and single hyphens only." }, { status: 400 });

  const sent = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const input = readInput(sent);
  if (!input) return Response.json({ error: "That didn’t arrive whole, so nothing was changed. Try again." }, { status: 400 });
  if (input.fields.draft === true) {
    return Response.json({ error: "Drafts aren’t sent to the repository, because it’s public. Save it on this device instead." }, { status: 400 });
  }
  if (joinBody(input).length > MAX_LENGTH) return Response.json({ error: "That’s too long to save." }, { status: 413 });

  try {
    const published = await readFile(place.file);
    if (input.sha && published?.sha !== input.sha) {
      throw new GitHubError("This changed since you opened it, so nothing was overwritten. Save a copy on this device, then open the newer version.", 409);
    }
    if (!input.sha && published) {
      throw new GitHubError(
        place.format === "now" ? "There’s already a Now page. Open it, then make your changes there." : "Something is already published at that address. Choose another.",
        409,
      );
    }

    const { text, fields, problems } = compose(place, input, published?.text ?? null);
    if (!text) return Response.json({ error: "Fix these first:", problems }, { status: 400 });
    if (fields) {
      const found = await checkAgainstRepository(place, fields, joinBody(input));
      if (found.length) return Response.json({ error: "Nothing was published. Fix these first:", problems: found }, { status: 400 });
    }
    // The same thing sent twice is one publication, not two.
    if (published?.text === text) return Response.json({ saved: true, unchanged: true, slug, sha: published.sha });

    const name = place.format === "now" ? "Now" : `${place.name}: ${fields!.title}`;
    const saved = await writeFile(place.file, text, `${input.sha ? "Update" : "Publish"} ${name}`, input.sha);
    return Response.json({ saved: true, slug, sha: saved.sha, commitUrl: saved.url });
  } catch (error) {
    return failed(error);
  }
}
