import type { Frame } from "@/frames/frames";

/**
 * Which photograph goes in which window.
 *
 * Photographs are kept as a list of takes, not as the contents of a frame, so
 * the same shoot can be dropped into any other frame afterwards.
 */

/** A captured picture: something to draw, and an address to show it by. */
export interface Photo {
  url: string;
  width: number;
  height: number;
  source: CanvasImageSource;
}

/** One press of the shutter. With two people linked, both cameras fire at once. */
export interface Take {
  host: Photo | null;
  guest: Photo | null;
}

export type Cell = { kind: "one"; photo: Photo | null } | { kind: "two"; left: Photo | null; right: Photo | null };

/**
 * Linked, and windows to share out evenly: you each get your own, side by
 * side. An odd number would leave somebody out, so there you share every one.
 */
export function ownWindows(slots: number, linked: boolean): boolean {
  return linked && slots % 2 === 0;
}

/** How many times the shutter has to fire to fill this frame. */
export function takesNeeded(slots: number, linked: boolean): number {
  return ownWindows(slots, linked) ? slots / 2 : slots;
}

/** The windows one take fills. */
export function slotsOfTake(slots: number, linked: boolean, take: number): number[] {
  return ownWindows(slots, linked) ? [take * 2, take * 2 + 1] : [take];
}

export function takeOfSlot(slots: number, linked: boolean, slot: number): number {
  return ownWindows(slots, linked) ? Math.floor(slot / 2) : slot;
}

/** What one window holds. A frame with more windows than there are takes goes round again. */
export function cellFor(frame: Frame, slot: number, takes: Take[], linked: boolean, wrap = false): Cell {
  const n = frame.slots.length;
  const at = takeOfSlot(n, linked, slot);
  const take = takes.length ? takes[wrap ? at % takes.length : at] : undefined;
  if (!linked) return { kind: "one", photo: take?.host ?? null };
  if (ownWindows(n, linked)) return { kind: "one", photo: (slot % 2 === 0 ? take?.host : take?.guest) ?? null };
  return { kind: "two", left: take?.host ?? null, right: take?.guest ?? null };
}
