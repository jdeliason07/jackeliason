/**
 * Redraws a photo at a sensible size. What comes out is only the picture: the camera's metadata,
 * with the place it was taken, doesn't survive being redrawn.
 */
export async function preparePhoto(file: File, longest = 2000): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  for (const quality of [0.86, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size < 2_900_000) return blob;
  }
  throw new Error("too large");
}
