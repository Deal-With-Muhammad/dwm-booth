"use client";

/**
 * The card stock a strip is printed on.
 *
 * These are flat scans of real paper — cotton, kraft, newsprint, linen — drawn
 * over the template's base colour. A flat fill is the single clearest sign that
 * a design was drawn by code rather than printed on something, and no amount of
 * clever geometry on top of a flat fill fixes it.
 */

export type PaperId = "cream" | "linen" | "newsprint" | "kraft" | "black" | "charcoal" | "navy" | "blush";

export const PAPERS: PaperId[] = ["cream", "linen", "newsprint", "kraft", "black", "charcoal", "navy", "blush"];

const cache = new Map<PaperId, HTMLImageElement>();
const pending = new Map<PaperId, Promise<void>>();
const listeners = new Set<() => void>();

/** Told when a sheet finishes loading, so anything already drawn can redraw. */
export function onPaperLoad(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** The sheet, if it is already in memory. Drawing is synchronous, so this cannot wait. */
export function paper(id: PaperId | undefined): HTMLImageElement | null {
  if (!id) return null;
  const have = cache.get(id);
  if (have) return have;
  void load(id);
  return null;
}

export function load(id: PaperId): Promise<void> {
  if (cache.has(id)) return Promise.resolve();
  const already = pending.get(id);
  if (already) return already;

  const job = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      cache.set(id, img);
      pending.delete(id);
      for (const fn of listeners) fn();
      resolve();
    };
    // A missing sheet is not worth breaking a strip over: the base colour stands in.
    img.onerror = () => {
      pending.delete(id);
      resolve();
    };
    img.src = `/paper/${id}.webp`;
  });
  pending.set(id, job);
  return job;
}

/** Warms every sheet, so a gallery of fifty designs does not pop in one by one. */
export function preloadPapers(): Promise<void[]> {
  return Promise.all(PAPERS.map(load));
}
