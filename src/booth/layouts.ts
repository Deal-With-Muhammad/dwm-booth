/**
 * How many shots a strip holds and how they sit on the paper.
 *
 * Everything is a fraction of the frame's width, so one description prints
 * the same whether it ends up 400px wide on a phone or 1200px in a download.
 */

export type LayoutId = "strip-4" | "strip-3" | "grid-4" | "grid-6" | "grid-9" | "duo" | "single" | "strip-6";

export interface Layout {
  id: LayoutId;
  name: string;
  /** Said out loud on the layout picker. */
  blurb: string;
  cols: number;
  rows: number;
  /** Width ÷ height of one photo cell. */
  cellAspect: number;
  /** Gap between cells, as a fraction of frame width. */
  gap: number;
  /** Margin around the whole block, as a fraction of frame width. */
  padding: number;
  /** Extra room under the last row for a caption, as a fraction of frame width. */
  footer: number;
  /** Print the same strip twice, side by side, the way a mall booth does. */
  twoUp?: boolean;
}

export const LAYOUTS: Layout[] = [
  {
    id: "strip-4",
    name: "Classic strip",
    blurb: "Four poses down one tall strip. The one everybody knows.",
    cols: 1,
    rows: 4,
    cellAspect: 1.35,
    gap: 0.022,
    padding: 0.055,
    footer: 0.15,
  },
  {
    id: "strip-3",
    name: "Short strip",
    blurb: "Three poses. Quicker, and it fits a phone case.",
    cols: 1,
    rows: 3,
    cellAspect: 1.3,
    gap: 0.024,
    padding: 0.06,
    footer: 0.16,
  },
  {
    id: "strip-6",
    name: "Long strip",
    blurb: "Six poses. Room to get properly silly by the end.",
    cols: 1,
    rows: 6,
    cellAspect: 1.45,
    gap: 0.018,
    padding: 0.05,
    footer: 0.12,
  },
  {
    id: "grid-4",
    name: "Four square",
    blurb: "Two by two. Reads well as a profile picture.",
    cols: 2,
    rows: 2,
    cellAspect: 0.8,
    gap: 0.03,
    padding: 0.06,
    footer: 0.14,
  },
  {
    id: "grid-6",
    name: "Six up",
    blurb: "Two across, three down. A contact sheet of the night.",
    cols: 2,
    rows: 3,
    cellAspect: 0.84,
    gap: 0.028,
    padding: 0.055,
    footer: 0.13,
  },
  {
    id: "grid-9",
    name: "Nine up",
    blurb: "Three by three. Every face you pulled, all at once.",
    cols: 3,
    rows: 3,
    cellAspect: 0.86,
    gap: 0.022,
    padding: 0.05,
    footer: 0.11,
  },
  {
    id: "duo",
    name: "Two shot",
    blurb: "Two frames side by side. Before and after.",
    cols: 2,
    rows: 1,
    cellAspect: 0.78,
    gap: 0.03,
    padding: 0.06,
    footer: 0.16,
  },
  {
    id: "single",
    name: "Polaroid",
    blurb: "One picture, one fat white border, one line underneath.",
    cols: 1,
    rows: 1,
    cellAspect: 1,
    gap: 0,
    padding: 0.07,
    footer: 0.22,
  },
];

export const LAYOUT_BY_ID = new Map(LAYOUTS.map((l) => [l.id, l]));

export function shotsIn(layout: Layout): number {
  return layout.cols * layout.rows;
}

export function layoutOrThrow(id: LayoutId): Layout {
  const found = LAYOUT_BY_ID.get(id);
  if (!found) throw new Error(`Unknown layout: ${id}`);
  return found;
}

/**
 * Where every photo sits, and how big the whole frame is, for a given width.
 * Pure arithmetic, so the same numbers drive the on-screen preview and the
 * full-size download.
 */
export interface Geometry {
  width: number;
  height: number;
  padding: number;
  gap: number;
  footer: number;
  cellWidth: number;
  cellHeight: number;
  cells: { x: number; y: number; w: number; h: number }[];
}

export function geometryFor(layout: Layout, width: number): Geometry {
  const padding = width * layout.padding;
  const gap = width * layout.gap;
  const footer = width * layout.footer;
  const cellWidth = (width - padding * 2 - gap * (layout.cols - 1)) / layout.cols;
  const cellHeight = cellWidth / layout.cellAspect;
  const height = padding * 2 + cellHeight * layout.rows + gap * (layout.rows - 1) + footer;

  const cells: Geometry["cells"] = [];
  for (let row = 0; row < layout.rows; row++) {
    for (let col = 0; col < layout.cols; col++) {
      cells.push({
        x: padding + col * (cellWidth + gap),
        y: padding + row * (cellHeight + gap),
        w: cellWidth,
        h: cellHeight,
      });
    }
  }
  return { width, height, padding, gap, footer, cellWidth, cellHeight, cells };
}
