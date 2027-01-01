import { failed, listFiles, readFile } from "@/lib/editor/github";
import { signedIn } from "@/lib/editor/session";
import { allKinds, kinds } from "@/lib/works/kinds";

/** The address of every work in the repository, and whether there's a Now. The studio already knows the published titles. */
export async function GET() {
  if (!(await signedIn())) return Response.json({ error: "Sign in first." }, { status: 401 });
  try {
    const [now, ...folders] = await Promise.all([
      readFile("content/now.md"),
      ...allKinds.map(async (kind) => (await listFiles(`content/${kinds[kind].folder}`)).map((file) => ({ kind, slug: file.name.slice(0, -".md".length) }))),
    ]);
    return Response.json({ works: folders.flat(), now: Boolean(now) });
  } catch (error) {
    return failed(error);
  }
}
