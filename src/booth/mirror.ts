/**
 * Whether a shot is flipped left-to-right.
 *
 * A front camera shows you a mirror, because that is what you expect to see
 * while you pose. Printing that mirror is usually wrong: writing in the
 * picture comes out backwards. So the preview is mirrored, the print is not,
 * unless you ask for it.
 */
export type MirrorMode = "preview-only" | "both" | "neither";

export function mirrorPreview(mode: MirrorMode): boolean {
  return mode !== "neither";
}

export function mirrorPrint(mode: MirrorMode): boolean {
  return mode === "both";
}
