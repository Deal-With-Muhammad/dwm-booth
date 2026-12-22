/**
 * A canvas as a JPEG. `toBlob` would be the usual way, but Chrome holds it back
 * until the page is idle, for up to a second; this takes a tenth of that.
 */
export function jpeg(c: HTMLCanvasElement, quality: number): Blob {
  const text = atob(c.toDataURL("image/jpeg", quality).split(",")[1] ?? "");
  if (!text) throw new Error("Couldn't keep that picture. Try again.");
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}
