import { failed, writeFile } from "@/lib/editor/github";
import { fromThisSite, signedIn } from "@/lib/editor/session";
import { isJpeg, photoFile } from "@/lib/editor/works";

const MOST = 3_000_000; // bytes; the studio sends photos already resized

/**
 * Adds one photo to the public repository. The studio has already resized it and, by redrawing
 * it, dropped its metadata, location included. A photo already there is never replaced.
 */
export async function PUT(request: Request) {
  if (!fromThisSite(request)) return Response.json({ error: "Not allowed." }, { status: 403 });
  if (!(await signedIn())) return Response.json({ error: "Your session ended. Sign in again." }, { status: 401 });
  const file = photoFile(new URL(request.url).searchParams.get("path"));
  if (!file) return Response.json({ error: "Name the photo with lowercase letters, numbers, and hyphens." }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MOST) return Response.json({ error: "That photo is too large." }, { status: 413 });
  if (!isJpeg(bytes)) return Response.json({ error: "That isn’t a photo this can use." }, { status: 400 });
  try {
    await writeFile(file, bytes, `Add photo: ${file.slice("public/".length)}`);
    return Response.json({ saved: true });
  } catch (error) {
    return failed(error);
  }
}
