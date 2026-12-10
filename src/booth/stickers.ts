"use client";

/**
 * The stickers a design can press onto its paper.
 *
 * Real booth frames — the Korean four-cut ones especially — are decorated with
 * die-cut stickers, and that is the genre. These are drawn art with a real
 * alpha channel rather than shapes assembled from code, which is the whole
 * difference between a frame and a clip-art border.
 *
 * They live in public/stickers and are loaded once, then shared by every strip.
 */

export const STICKERS = [
  "heart", "hearts", "bow", "envelope", "cherries", "strawberry", "icecream", "cupcake",
  "cat", "bear", "bunny", "duck", "puppy", "panda", "frog", "chick",
  "car", "scooter", "balloon", "rainbow", "daisy", "butterfly", "mushroom", "sparkle",
] as const;

export type StickerId = (typeof STICKERS)[number];

const cache = new Map<StickerId, HTMLImageElement>();
const pending = new Map<StickerId, Promise<void>>();
const listeners = new Set<() => void>();

/** Told when a sticker arrives, so anything already drawn can redraw. */
export function onStickerLoad(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** The sticker, if it is already in memory. Drawing is synchronous, so this cannot wait. */
export function sticker(id: StickerId | undefined): HTMLImageElement | null {
  if (!id) return null;
  const have = cache.get(id);
  if (have) return have;
  void load(id);
  return null;
}

export function load(id: StickerId): Promise<void> {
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
    // A missing sticker leaves the paper bare rather than breaking the strip.
    img.onerror = () => {
      pending.delete(id);
      resolve();
    };
    img.src = `/stickers/${id}.webp`;
  });
  pending.set(id, job);
  return job;
}

/** Warms the ones a page is about to draw. */
export function preloadStickers(ids: StickerId[]): Promise<void[]> {
  return Promise.all([...new Set(ids)].map(load));
}
