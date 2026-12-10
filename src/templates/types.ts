import type { LayoutId } from "@/booth/layouts";
import type { PaperId } from "@/booth/paper";
import type { StickerId } from "@/booth/stickers";

/**
 * A template is the paper your photos are printed on: its colour, the shape
 * of the windows cut into it, and everything printed around them.
 *
 * It is pure data. One renderer (src/booth/render.ts) understands all of it,
 * so a new design is a new object in templates.ts, never new drawing code.
 */

/**
 * Eight sets. A design belongs to a set because of what it IS — a film stock, a
 * document, a sticker sheet — not because of what colour it happens to be.
 * Within a set, designs differ by material, structure or type; never by hue
 * alone, which is what made the first fifty read as one design in fifty coats.
 */
export type TemplateCategory =
  | "rebate"
  | "film"
  | "document"
  | "stickers"
  | "fortwo"
  | "party"
  | "quiet"
  | "seasonal";

export const CATEGORY_NAMES: Record<TemplateCategory, string> = {
  rebate: "Rebate",
  film: "Film stock",
  document: "Document",
  stickers: "Sticker club",
  fortwo: "For two",
  party: "Party",
  quiet: "Quiet",
  seasonal: "Seasonal",
};

/** The order the gallery lists them in: plainest first, loudest in the middle. */
export const CATEGORY_ORDER: TemplateCategory[] = [
  "stickers",
  "rebate",
  "film",
  "document",
  "fortwo",
  "party",
  "quiet",
  "seasonal",
];

/** Where something sits, in fractions of the frame: 0,0 is the top left corner. */
export interface Anchor {
  x: number;
  y: number;
  align?: "left" | "center" | "right";
}

export type FontRole = "display" | "mono" | "sans" | "serif" | "script";

/** A flat colour, or a gradient down the page. */
export type Paint = string | { from: string; to: string; angle?: number };

export type Mark =
  /** A line of printed words. {date} and {code} are filled in when it prints. */
  | { kind: "text"; text: string; at: Anchor; font?: FontRole; size: number; color?: string; tracking?: number; rotate?: number; opacity?: number }
  /** A five-pointed star, the booth's own signature. */
  | { kind: "star"; at: Anchor; size: number; color?: string; rotate?: number; filled?: boolean }
  | { kind: "heart"; at: Anchor; size: number; color?: string; rotate?: number; filled?: boolean }
  /** A four-point sparkle. */
  | { kind: "sparkle"; at: Anchor; size: number; color?: string }
  /** Film perforations down one or both edges. */
  | { kind: "sprockets"; side: "left" | "right" | "both"; color?: string; opacity?: number }
  /** A solid band across the page. */
  | { kind: "band"; at: Anchor; height: number; color?: string; opacity?: number }
  /** A hairline rule across the page. */
  | { kind: "rule"; at: Anchor; width?: number; thickness?: number; color?: string }
  /** Evenly spaced dots, like a halftone edge. */
  | { kind: "dots"; at: Anchor; width: number; size?: number; color?: string; count?: number }
  /** A fake barcode, for the receipt look. */
  | { kind: "barcode"; at: Anchor; width: number; height: number; color?: string }
  /** A torn piece of washi tape, rotated. */
  | { kind: "tape"; at: Anchor; width: number; height: number; color?: string; rotate?: number }
  /** A ring, drawn as an outline. */
  | { kind: "ring"; at: Anchor; size: number; color?: string; thickness?: number }
  /**
   * A die-cut sticker pressed onto the paper. `size` is a fraction of the
   * frame's width; `rotate` is degrees. Stickers belong in the margins, the
   * gutters and the caption band — a sticker across somebody's face is a
   * design that has stopped being about the photograph.
   */
  | { kind: "sticker"; id: StickerId; at: Anchor; size: number; rotate?: number; opacity?: number };

export interface Template {
  id: string;
  name: string;
  category: TemplateCategory;
  /** Paid designs. They still render, but the download is watermarked until unlocked. */
  premium: boolean;
  /** Layouts this design was drawn for. Everything adapts, this is just the shortlist. */
  fits: LayoutId[] | "any";
  paper: Paint;
  /**
   * A scan of real card stock, drawn over the base colour. Without one the
   * design is a flat fill, which is what makes code-drawn frames look cheap.
   */
  stock?: PaperId;
  /** How strongly the stock shows through. Defaults to a believable 0.5. */
  stockStrength?: number;
  /** Default colour for marks that do not name their own. */
  ink: string;
  accent: string;
  cell: {
    /** Corner rounding, as a fraction of the cell's width. */
    radius: number;
    shape: "rect" | "arch" | "circle";
    border?: { color: string; width: number };
    /** A gap between the window and the photo, in fractions of the cell width. */
    inset?: number;
    /** Paper shows through here when a photo is missing. */
    empty?: string;
  };
  /** The line under the last photo. Null for designs that print nothing there. */
  caption: {
    text: string;
    font?: FontRole;
    size?: number;
    color?: string;
    tracking?: number;
  } | null;
  marks: Mark[];
  /** The filter this design was drawn against. Picking the design suggests it. */
  suggestedFilter?: string;
}
