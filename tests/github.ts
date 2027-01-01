import { createHash } from "node:crypto";
import { createServer } from "node:http";

/**
 * A stand-in for the GitHub contents API, with the same rules about shas: creating over a file
 * that exists, or updating from an old version, is refused. Files live in memory. Nothing that
 * uses this can reach the real repository.
 *
 * Run it by itself for working on the studio:  npx tsx tests/github.ts 4600
 */
export function standIn(initial: Record<string, string> = {}) {
  const files = new Map<string, Buffer>(Object.entries(initial).map(([path, text]) => [path, Buffer.from(text)]));
  const commits: { path: string; message: string }[] = [];
  const shaOf = (bytes: Buffer) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

  const server = createServer(async (request, response) => {
    const url = new URL(request.url!, "http://stand-in");
    const path = decodeURIComponent(url.pathname).replace(/^\/repos\/[^/]+\/[^/]+\/contents\//, "");
    const say = (status: number, body: unknown) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    const bytes = files.get(path);

    if (request.method === "GET") {
      if (bytes) {
        if (request.headers.accept?.includes("raw")) return response.writeHead(200).end(bytes);
        return say(200, { type: "file", sha: shaOf(bytes), content: bytes.toString("base64") });
      }
      const inside = [...files.keys()].filter((file) => file.startsWith(`${path}/`) && !file.slice(path.length + 1).includes("/"));
      return inside.length ? say(200, inside.map((file) => ({ type: "file", name: file.slice(path.length + 1), path: file }))) : say(404, { message: "Not Found" });
    }
    if (request.method === "PUT") {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const { content, message, sha } = JSON.parse(Buffer.concat(chunks).toString());
      if (bytes && !sha) return say(422, { message: "Invalid request.\n\n\"sha\" wasn't supplied." });
      if (sha && (!bytes || shaOf(bytes) !== sha)) return say(409, { message: `${path} does not match ${sha}` });
      const next = Buffer.from(content, "base64");
      files.set(path, next);
      commits.push({ path, message });
      return say(bytes ? 200 : 201, { content: { sha: shaOf(next) }, commit: { sha: `commit${commits.length}`, html_url: "http://stand-in/commit" } });
    }
    say(405, {});
  });
  return { server, files, commits };
}

if (process.argv[1]?.endsWith("github.ts")) {
  const port = Number(process.argv[2] ?? 4600);
  const { server, commits } = standIn();
  server.listen(port, () => console.log(`Stand-in for GitHub at http://localhost:${port}, in memory only.`));
  process.on("SIGUSR2", () => console.log(JSON.stringify(commits)));
}
