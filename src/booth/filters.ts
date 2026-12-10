/**
 * The looks you can put on a shot.
 *
 * Each one is a plain CSS filter string. The same string styles the live
 * camera preview and is handed to the canvas when the strip is drawn, so what
 * you see while posing is what comes out of the printer.
 */

export interface Filter {
  id: string;
  name: string;
  /** A CSS filter list, or "" for the untouched picture. */
  css: string;
  /** Painted over the photo afterwards, for warmth a filter can't give. */
  wash?: { color: string; mode: GlobalCompositeOperation; alpha: number };
  /** Premium filters need an account on a paid plan. */
  premium?: boolean;
}

export const FILTERS: Filter[] = [
  { id: "none", name: "As is", css: "" },
  { id: "bw", name: "Black & white", css: "grayscale(1) contrast(1.08)" },
  { id: "noir", name: "Noir", css: "grayscale(1) contrast(1.45) brightness(0.92)" },
  { id: "silver", name: "Soft silver", css: "grayscale(1) contrast(0.9) brightness(1.12)" },
  { id: "sepia", name: "Sepia", css: "sepia(0.72) contrast(1.05) brightness(1.02)" },
  {
    id: "film",
    name: "Warm film",
    css: "saturate(1.12) contrast(1.06) brightness(1.03)",
    wash: { color: "#ff9d4d", mode: "soft-light", alpha: 0.22 },
  },
  {
    id: "faded",
    name: "Faded",
    css: "saturate(0.78) contrast(0.88) brightness(1.1)",
    wash: { color: "#fff0d8", mode: "overlay", alpha: 0.2 },
  },
  {
    id: "cool",
    name: "Cool",
    css: "saturate(1.04) contrast(1.04)",
    wash: { color: "#5ea8ff", mode: "soft-light", alpha: 0.24 },
  },
  { id: "vivid", name: "Vivid", css: "saturate(1.42) contrast(1.12)" },
  {
    id: "dream",
    name: "Dreamy",
    css: "saturate(1.1) brightness(1.08) blur(0.4px)",
    wash: { color: "#ffc7e0", mode: "soft-light", alpha: 0.26 },
  },
  { id: "nineties", name: "'90s", css: "saturate(1.3) contrast(1.22) hue-rotate(-6deg)" },
  {
    id: "cyan",
    name: "Cyanotype",
    css: "grayscale(1) contrast(1.15) brightness(1.02)",
    wash: { color: "#1b63c9", mode: "multiply", alpha: 0.5 },
    premium: true,
  },
  {
    id: "rose",
    name: "Rose glass",
    css: "saturate(1.16) brightness(1.04)",
    wash: { color: "#ff2e63", mode: "soft-light", alpha: 0.3 },
    premium: true,
  },
  {
    id: "lomo",
    name: "Lomo",
    css: "saturate(1.5) contrast(1.3) brightness(0.98)",
    wash: { color: "#1d2a6b", mode: "soft-light", alpha: 0.26 },
    premium: true,
  },
  {
    id: "infra",
    name: "Infrared",
    css: "saturate(1.4) hue-rotate(300deg) contrast(1.2)",
    premium: true,
  },
];

export const FILTER_BY_ID = new Map(FILTERS.map((f) => [f.id, f]));

export function filterOrDefault(id: string | undefined): Filter {
  return (id && FILTER_BY_ID.get(id)) || FILTERS[0]!;
}

/** Everything a filter does that a CSS `filter` can express, for the preview. */
export function previewCss(filter: Filter): string {
  return filter.css || "none";
}
