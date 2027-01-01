import { site } from "@/lib/config";

/**
 * The studio's storage is the repository itself: works are read from and
 * committed to content/ on the production branch through the GitHub contents
 * API. Every save is a commit, so Vercel redeploys it like any push. The
 * repository is public, so whatever is written here can be read by anyone.
 *
 * GITHUB_TOKEN: a fine-grained token for this repository only, with
 * "Contents: Read and write" (see README.md). GITHUB_API_URL exists only so
 * the editor can be tested against a stand-in server; leave it unset.
 */

const API = process.env.GITHUB_API_URL ?? "https://api.github.com";
const { owner, name, branch } = site.repository;

/**
 * Publishing works only from the live site. A preview deployment or a laptop can open the studio
 * and read, but not write, unless it's pointed at a stand-in server for testing.
 */
export function mayWrite(): boolean {
  return process.env.VERCEL_ENV === "production" || (Boolean(process.env.GITHUB_API_URL) && !API.includes("api.github.com"));
}

/** The token, without the spaces, line breaks, or quotes that can come along when it's pasted into Vercel. */
const token = () => (process.env.GITHUB_TOKEN ?? "").replace(/^[\s"']+|[\s"']+$/g, "");

export class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function github(path: string, init: RequestInit = {}, accept = "application/vnd.github+json"): Promise<Response> {
  const response = await fetch(`${API}/repos/${owner}/${name}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: accept,
      Authorization: `Bearer ${token()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "jackeliason.com-editor",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  return response;
}

const contentsPath = (file: string) => `/contents/${file.split("/").map(encodeURIComponent).join("/")}`;

/** Says which problem it is, in GitHub's own words too. Never includes the token itself. */
async function failure(response: Response, doing: string): Promise<GitHubError> {
  const detail = (await response.json().catch(() => ({}))) as { message?: string };
  const said = `GitHub answered ${response.status} while ${doing}${detail.message ? `: "${detail.message}"` : "."}`;
  return new GitHubError([said, advice(response)].filter(Boolean).join(" "), response.status);
}

function advice(response: Response): string {
  if (response.status === 401) {
    return /^(github_pat_|ghp_)\w+$/.test(token())
      ? "The token has expired, was revoked, or was not copied whole. Put a new one in GITHUB_TOKEN in Vercel, then redeploy."
      : "GITHUB_TOKEN doesn't look like a GitHub token, which starts with github_pat_. Paste the token itself in Vercel, then redeploy.";
  }
  if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
    return "Too many requests for now. Try again later.";
  }
  if (response.status === 403) {
    return `The token works, but isn't allowed to do this. On GitHub, give it access to ${owner}/${name} with Contents: Read and write.`;
  }
  return "";
}

/** A file's text and its blob sha (needed to update it), or null if it doesn't exist. */
export async function readFile(file: string): Promise<{ text: string; sha: string } | null> {
  const response = await github(`${contentsPath(file)}?ref=${encodeURIComponent(branch)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw await failure(response, `reading ${file}`);
  const data = (await response.json()) as { content?: string; sha: string; type: string };
  if (data.type !== "file" || data.content === undefined) throw new GitHubError(`${file} is not a file.`, 500);
  return { text: Buffer.from(data.content, "base64").toString("utf8"), sha: data.sha };
}

/** A file's raw bytes (for images, which can be too large for the JSON form), or null if it doesn't exist. */
export async function readBytes(file: string): Promise<Uint8Array | null> {
  const response = await github(
    `${contentsPath(file)}?ref=${encodeURIComponent(branch)}`,
    {},
    "application/vnd.github.raw+json",
  );
  if (response.status === 404) return null;
  if (!response.ok) throw await failure(response, `reading ${file}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** The Markdown files in a directory (empty if the directory doesn't exist yet). */
export async function listFiles(directory: string): Promise<{ name: string; path: string }[]> {
  const response = await github(`${contentsPath(directory)}?ref=${encodeURIComponent(branch)}`);
  if (response.status === 404) return [];
  if (!response.ok) throw await failure(response, `listing ${directory}`);
  const entries = (await response.json()) as { name: string; path: string; type: string }[];
  return entries.filter((entry) => entry.type === "file" && entry.name.endsWith(".md"));
}

/**
 * Creates or updates a file in one commit. Pass the sha the file had when it was
 * opened; if it has changed since, GitHub refuses and nothing is overwritten.
 * Without a sha it only ever creates: a file already there is left alone.
 */
export async function writeFile(
  file: string,
  content: string | Uint8Array,
  message: string,
  sha?: string,
): Promise<{ sha: string; commit: string; url: string }> {
  if (!mayWrite()) throw new GitHubError("Publishing only works from the live site. Nothing was changed.", 403);
  const response = await github(contentsPath(file), {
    method: "PUT",
    body: JSON.stringify({ message, content: Buffer.from(content as string).toString("base64"), branch, ...(sha ? { sha } : {}) }),
  });
  if (response.status === 409 || (response.status === 422 && sha)) {
    throw new GitHubError("This changed since you opened it, so nothing was overwritten. Save a copy on this device, then open the newer version.", 409);
  }
  if (response.status === 422) {
    throw new GitHubError("Something is already published at that address. Choose another.", 409);
  }
  if (!response.ok) throw await failure(response, `saving ${file}`);
  const data = (await response.json()) as { content: { sha: string }; commit: { sha: string; html_url: string } };
  return { sha: data.content.sha, commit: data.commit.sha, url: data.commit.html_url };
}

/** What to tell the browser about any failure, without leaking anything internal. */
export function failed(error: unknown): Response {
  if (error instanceof GitHubError) {
    return Response.json({ error: error.message }, { status: [403, 409].includes(error.status) && !error.message.startsWith("GitHub") ? error.status : 502 });
  }
  return Response.json({ error: "Something went wrong. Nothing was changed." }, { status: 500 });
}
