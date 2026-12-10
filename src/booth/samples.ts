"use client";

/**
 * The photographs used to show a design off before anyone has posed.
 *
 * These are real pictures, not shapes drawn in code. A photo booth is a product
 * made of faces: a design shown around a grey silhouette tells you nothing about
 * whether you would want to print it, and reads as a wireframe.
 *
 * They live in public/samples and are loaded once, then shared by every strip
 * on the page.
 */

/** Every sample, in load order. */
const COUNT = 16;

/**
 * Which shots have exactly one person in them.
 *
 * Linked mode splits each window down the middle and puts one person on each
 * side, so previewing it needs single-person pictures; a group shot cropped in
 * half is a mess of elbows.
 */
const SOLO = [1, 2, 3, 4, 5, 6, 7, 8, 10, 14];
const GROUP = [9, 11, 12, 13, 15, 16];

const cache = new Map<number, HTMLImageElement>();
const loading = new Map<number, Promise<HTMLImageElement>>();

function src(n: number): string {
  return `/samples/${String(n).padStart(2, "0")}.webp`;
}

function load(n: number): Promise<HTMLImageElement> {
  const have = cache.get(n);
  if (have) return Promise.resolve(have);
  const already = loading.get(n);
  if (already) return already;

  const job = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      cache.set(n, img);
      loading.delete(n);
      resolve(img);
    };
    img.onerror = () => {
      loading.delete(n);
      reject(new Error(`Couldn't load sample ${n}`));
    };
    img.src = src(n);
  });
  loading.set(n, job);
  return job;
}

/**
 * A strip's worth of sample photographs.
 *
 * `seed` walks the list, so two strips side by side on the same page are never
 * the same four faces. `solo` restricts it to single-person shots.
 */
export async function sampleShots(count: number, seed = 0, solo = false): Promise<HTMLImageElement[]> {
  const pool = solo ? SOLO : [...GROUP, ...SOLO];
  const picks: number[] = [];
  for (let i = 0; i < count; i++) picks.push(pool[(seed + i) % pool.length]!);
  return Promise.all(picks.map(load));
}

/** The handful used on the landing page, preloaded so the hero is never empty. */
export function preloadSamples(): void {
  if (typeof window === "undefined") return;
  for (let n = 1; n <= Math.min(8, COUNT); n++) void load(n).catch(() => {});
}

export const SAMPLE_COUNT = COUNT;
