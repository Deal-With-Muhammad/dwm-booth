/**
 * Draws a finished strip onto a canvas.
 *
 * The same function makes the little preview you watch while you shoot and
 * the full-size picture you download: only `width` changes. That is the whole
 * reason templates are data — one renderer, one set of arithmetic, no chance
 * of the preview and the print drifting apart.
 */

import { geometryFor, type Geometry, type Layout } from "./layouts";
import type { Filter } from "./filters";
import type { Anchor, FontRole, Mark, Paint, Template } from "@/templates/types";
import { paper as paperStock } from "./paper";
import { sticker as stickerArt } from "./stickers";

/** Anything we can draw a photo from. */
export type Shot = CanvasImageSource & { width: number; height: number };

/**
 * What goes in one window.
 *
 * A single picture when one person is shooting. A pair when two people are
 * linked: the window is split and you get one of each, side by side, from the
 * same moment. `null` on either side means that person's shot hasn't landed
 * yet, which is what the preview shows while a strip is still filling up.
 */
export type CellContent = Shot | { a: Shot | null; b: Shot | null; split: "vertical" | "horizontal" } | null;

function isPair(c: CellContent): c is { a: Shot | null; b: Shot | null; split: "vertical" | "horizontal" } {
  return !!c && typeof c === "object" && "split" in c;
}

export interface RenderOptions {
  layout: Layout;
  template: Template;
  /** One per cell, in order. Holes are allowed: a missing shot leaves an empty window. */
  shots: CellContent[];
  filter: Filter;
  /** Width of the finished frame in pixels. Height follows from the layout. */
  width: number;
  /** Flip each photo left-to-right (what the front camera showed you). */
  mirror?: boolean;
  /** Replaces {caption} in the template, and the caption line itself. */
  caption?: string;
  /** Replaces {date}. Defaults to today. */
  date?: Date;
  /** Replaces {code}. The session code, when there was one. */
  code?: string;
  /** Printed faintly across the paper until a premium design is paid for. */
  watermark?: string;
}

// The canvas can only draw a face the document has loaded; these match the
// families imported in src/app/layout.tsx.
const FONT_STACKS: Record<FontRole, string> = {
  display: `Gloock, "Times New Roman", Georgia, serif`,
  mono: `"DM Mono", ui-monospace, "Courier New", monospace`,
  sans: `Figtree, Inter, system-ui, sans-serif`,
  serif: `Newsreader, Georgia, "Times New Roman", serif`,
  script: `Newsreader, Georgia, serif`,
};

/** Browsers that cannot filter on a canvas still get the picture, just plain. */
function canFilter(ctx: CanvasRenderingContext2D): boolean {
  return typeof ctx.filter === "string";
}

function paint(ctx: CanvasRenderingContext2D, p: Paint, w: number, h: number): string | CanvasGradient {
  if (typeof p === "string") return p;
  const angle = ((p.angle ?? 90) * Math.PI) / 180;
  const dx = Math.cos(angle) * w;
  const dy = Math.sin(angle) * h;
  const g = ctx.createLinearGradient((w - dx) / 2, (h - dy) / 2, (w + dx) / 2, (h + dy) / 2);
  g.addColorStop(0, p.from);
  g.addColorStop(1, p.to);
  return g;
}

function fill(text: string, opts: Pick<RenderOptions, "caption" | "date" | "code">): string {
  const date = opts.date ?? new Date();
  return text
    .replace(/\{caption\}/g, opts.caption ?? "")
    .replace(/\{code\}/g, opts.code ?? "")
    .replace(/\{date\}/g, date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }).toUpperCase())
    .replace(/\{date\.short\}/g, date.toLocaleDateString(undefined, { day: "2-digit", month: "2-digit", year: "2-digit" }))
    .replace(/\{year\}/g, String(date.getFullYear()))
    .replace(/\{time\}/g, date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }));
}

/** Letter-spacing by hand, because canvas only grew `letterSpacing` recently. */
function drawTracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number, align: "left" | "center" | "right") {
  if (!tracking) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }
  const chars = [...text];
  const total = chars.reduce((sum, c) => sum + ctx.measureText(c).width, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  ctx.textAlign = "left";
  for (const c of chars) {
    ctx.fillText(c, cursor, y);
    cursor += ctx.measureText(c).width + tracking;
  }
}

function at(a: Anchor, g: Geometry): { x: number; y: number; align: "left" | "center" | "right" } {
  return { x: a.x * g.width, y: a.y * g.height, align: a.align ?? "center" };
}

// ---------- shapes ----------

function windowPath(ctx: CanvasRenderingContext2D, shape: Template["cell"]["shape"], radius: number, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  if (shape === "circle") {
    const r = Math.min(w, h) / 2;
    ctx.ellipse(x + w / 2, y + h / 2, r, r, 0, 0, Math.PI * 2);
    return;
  }
  if (shape === "arch") {
    const r = w / 2;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    return;
  }
  ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const outer = size / 2;
  const inner = outer * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.75);
  ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.35, cx - s * 0.5, cy - s * 1.2, cx, cy - s * 0.4);
  ctx.bezierCurveTo(cx + s * 0.5, cy - s * 1.2, cx + s * 1.5, cy - s * 0.35, cx, cy + s * 0.75);
  ctx.closePath();
}

function sparklePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size / 2;
  const w = s * 0.26;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.quadraticCurveTo(cx + w, cy - w, cx + s, cy);
  ctx.quadraticCurveTo(cx + w, cy + w, cx, cy + s);
  ctx.quadraticCurveTo(cx - w, cy + w, cx - s, cy);
  ctx.quadraticCurveTo(cx - w, cy - w, cx, cy - s);
  ctx.closePath();
}

// ---------- the marks printed on the paper ----------

function drawMark(ctx: CanvasRenderingContext2D, mark: Mark, tpl: Template, g: Geometry, opts: RenderOptions) {
  const unit = g.width;
  ctx.save();

  switch (mark.kind) {
    case "text": {
      const p = at(mark.at, g);
      const size = mark.size * unit;
      ctx.font = `${size}px ${FONT_STACKS[mark.font ?? "mono"]}`;
      ctx.fillStyle = mark.color ?? tpl.ink;
      ctx.globalAlpha = mark.opacity ?? 1;
      ctx.textBaseline = "middle";
      if (mark.rotate) {
        ctx.translate(p.x, p.y);
        ctx.rotate((mark.rotate * Math.PI) / 180);
        drawTracked(ctx, fill(mark.text, opts), 0, 0, (mark.tracking ?? 0) * unit, p.align);
      } else {
        drawTracked(ctx, fill(mark.text, opts), p.x, p.y, (mark.tracking ?? 0) * unit, p.align);
      }
      break;
    }
    case "star":
    case "heart":
    case "sparkle": {
      const p = at(mark.at, g);
      const size = mark.size * unit;
      ctx.translate(p.x, p.y);
      if ("rotate" in mark && mark.rotate) ctx.rotate((mark.rotate * Math.PI) / 180);
      const path = mark.kind === "star" ? starPath : mark.kind === "heart" ? heartPath : sparklePath;
      path(ctx, 0, 0, size);
      const filled = !("filled" in mark) || mark.filled !== false;
      if (filled) {
        ctx.fillStyle = mark.color ?? tpl.accent;
        ctx.fill();
      } else {
        ctx.strokeStyle = mark.color ?? tpl.accent;
        ctx.lineWidth = size * 0.1;
        ctx.stroke();
      }
      break;
    }
    case "sprockets": {
      const holeW = unit * 0.026;
      const holeH = holeW * 1.5;
      const step = holeH * 2;
      ctx.fillStyle = mark.color ?? tpl.ink;
      ctx.globalAlpha = mark.opacity ?? 1;
      const columns = mark.side === "both" ? [g.padding * 0.3, g.width - g.padding * 0.3 - holeW] : mark.side === "left" ? [g.padding * 0.3] : [g.width - g.padding * 0.3 - holeW];
      for (const x of columns) {
        for (let y = step * 0.6; y < g.height - step * 0.6; y += step) {
          ctx.beginPath();
          ctx.roundRect(x, y, holeW, holeH, holeW * 0.3);
          ctx.fill();
        }
      }
      break;
    }
    case "band": {
      const p = at(mark.at, g);
      ctx.fillStyle = mark.color ?? tpl.accent;
      ctx.globalAlpha = mark.opacity ?? 1;
      ctx.fillRect(0, p.y, g.width, mark.height * unit);
      break;
    }
    case "rule": {
      const p = at(mark.at, g);
      const w = (mark.width ?? 1 - tpl.cell.radius) * g.width;
      const t = (mark.thickness ?? 0.004) * unit;
      ctx.fillStyle = mark.color ?? tpl.ink;
      ctx.fillRect(p.align === "center" ? p.x - w / 2 : p.align === "right" ? p.x - w : p.x, p.y, w, t);
      break;
    }
    case "dots": {
      const p = at(mark.at, g);
      const r = (mark.size ?? 0.008) * unit;
      const count = mark.count ?? 12;
      const w = mark.width * g.width;
      const start = p.align === "center" ? p.x - w / 2 : p.align === "right" ? p.x - w : p.x;
      ctx.fillStyle = mark.color ?? tpl.ink;
      for (let i = 0; i < count; i++) {
        ctx.beginPath();
        ctx.arc(start + (w / Math.max(1, count - 1)) * i, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "barcode": {
      const p = at(mark.at, g);
      const w = mark.width * g.width;
      const h = mark.height * unit;
      const start = p.align === "center" ? p.x - w / 2 : p.align === "right" ? p.x - w : p.x;
      ctx.fillStyle = mark.color ?? tpl.ink;
      // Fixed pattern, so the same strip always prints the same bars.
      const widths = [3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 3, 1, 2];
      const total = widths.reduce((a, b) => a + b, 0) * 2;
      let x = start;
      widths.forEach((bw, i) => {
        const px = (bw / total) * w * 2;
        if (i % 2 === 0) ctx.fillRect(x, p.y, px * 0.86, h);
        x += px;
      });
      break;
    }
    case "tape": {
      const p = at(mark.at, g);
      const w = mark.width * g.width;
      const h = mark.height * unit;
      ctx.translate(p.x, p.y);
      ctx.rotate(((mark.rotate ?? -8) * Math.PI) / 180);
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = mark.color ?? tpl.accent;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      // Torn ends.
      ctx.globalAlpha = 1;
      ctx.fillStyle = mark.color ?? tpl.accent;
      break;
    }
    case "sticker": {
      const art = stickerArt(mark.id);
      if (art && art.width) {
        const p = at(mark.at, g);
        const w = mark.size * g.width;
        const h = (art.height / art.width) * w;
        ctx.globalAlpha = mark.opacity ?? 1;
        ctx.translate(p.x, p.y);
        if (mark.rotate) ctx.rotate((mark.rotate * Math.PI) / 180);
        ctx.drawImage(art, -w / 2, -h / 2, w, h);
      }
      break;
    }
    case "ring": {
      const p = at(mark.at, g);
      const size = mark.size * unit;
      ctx.strokeStyle = mark.color ?? tpl.accent;
      ctx.lineWidth = (mark.thickness ?? 0.006) * unit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

// ---------- the whole strip ----------

export function renderStrip(canvas: HTMLCanvasElement, opts: RenderOptions): Geometry {
  const { layout, template: tpl, shots, filter, width, mirror } = opts;
  const g = geometryFor(layout, width);
  const dpr = 1; // `width` is already the pixel width we want.

  canvas.width = Math.round(g.width * dpr);
  canvas.height = Math.round(g.height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the strip.");
  const filtersWork = canFilter(ctx);

  // 1. the paper: a base colour, then the card stock it is printed on
  ctx.fillStyle = paint(ctx, tpl.paper, g.width, g.height);
  ctx.fillRect(0, 0, g.width, g.height);

  const stock = paperStock(tpl.stock);
  if (stock && stock.width) {
    ctx.save();
    // Cover the whole sheet. The grain ends up a little larger than life, which
    // is what you want: at strip size it reads as card rather than as noise.
    const scale = Math.max(g.width / stock.width, g.height / stock.height);
    const w = stock.width * scale;
    const h = stock.height * scale;
    ctx.globalAlpha = tpl.stockStrength ?? 0.5;
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(stock, (g.width - w) / 2, (g.height - h) / 2, w, h);
    // Multiply alone only ever darkens; a soft-light pass puts the highlights back.
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = (tpl.stockStrength ?? 0.5) * 0.7;
    ctx.drawImage(stock, (g.width - w) / 2, (g.height - h) / 2, w, h);
    ctx.restore();
  }

  // 2. anything meant to sit behind the photos
  for (const mark of tpl.marks) {
    if (mark.kind === "band" || mark.kind === "sprockets") drawMark(ctx, mark, tpl, g, opts);
  }

  // 3. the photos
  const radius = tpl.cell.radius * g.cellWidth;
  const inset = (tpl.cell.inset ?? 0) * g.cellWidth;

  /** Fills one rectangle with one photo: cover-fit, filtered, optionally mirrored. */
  const drawInto = (shot: Shot | null, x: number, y: number, w: number, h: number) => {
    if (!shot) {
      ctx.fillStyle = tpl.cell.empty ?? "rgba(0,0,0,0.08)";
      ctx.fillRect(x, y, w, h);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Cover-fit: fill the window, crop the overflow, never squash a face.
    const scale = Math.max(w / shot.width, h / shot.height);
    const dw = shot.width * scale;
    const dh = shot.height * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;

    if (filtersWork && filter.css) ctx.filter = filter.css;
    if (mirror) {
      ctx.translate(x + w / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + w / 2), 0);
    }
    ctx.drawImage(shot, dx, dy, dw, dh);
    if (filtersWork) ctx.filter = "none";
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (filter.wash) {
      ctx.globalCompositeOperation = filter.wash.mode;
      ctx.globalAlpha = filter.wash.alpha;
      ctx.fillStyle = filter.wash.color;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  };

  g.cells.forEach((cell, i) => {
    const x = cell.x + inset;
    const y = cell.y + inset;
    const w = cell.w - inset * 2;
    const h = cell.h - inset * 2;
    const content = shots[i] ?? null;

    ctx.save();
    windowPath(ctx, tpl.cell.shape, radius, x, y, w, h);
    ctx.clip();

    if (isPair(content)) {
      // Two people, one moment. A hairline keeps the join visible on purpose.
      const line = Math.max(1, w * 0.006);
      if (content.split === "vertical") {
        const half = (w - line) / 2;
        drawInto(content.a, x, y, half, h);
        drawInto(content.b, x + half + line, y, half, h);
        ctx.fillStyle = typeof tpl.paper === "string" ? tpl.paper : tpl.accent;
        ctx.fillRect(x + half, y, line, h);
      } else {
        const half = (h - line) / 2;
        drawInto(content.a, x, y, w, half);
        drawInto(content.b, x, y + half + line, w, half);
        ctx.fillStyle = typeof tpl.paper === "string" ? tpl.paper : tpl.accent;
        ctx.fillRect(x, y + half, w, line);
      }
    } else {
      drawInto(content, x, y, w, h);
    }
    ctx.restore();

    if (tpl.cell.border) {
      ctx.save();
      ctx.strokeStyle = tpl.cell.border.color;
      ctx.lineWidth = tpl.cell.border.width * g.cellWidth;
      windowPath(ctx, tpl.cell.shape, radius, x, y, w, h);
      ctx.stroke();
      ctx.restore();
    }
  });

  // 4. everything printed on top, then the stickers, which sit on top of that
  //    because a sticker is pressed on after the paper comes out.
  for (const mark of tpl.marks) {
    if (mark.kind !== "band" && mark.kind !== "sprockets" && mark.kind !== "sticker") {
      drawMark(ctx, mark, tpl, g, opts);
    }
  }

  // 5. the caption line under the last photo
  const captionText = opts.caption?.trim() || (tpl.caption ? fill(tpl.caption.text, opts) : "");
  if (tpl.caption && captionText) {
    const size = (tpl.caption.size ?? 0.05) * g.width;
    const lastRow = g.cells[g.cells.length - 1]!;
    const footerTop = lastRow.y + lastRow.h;
    ctx.save();
    ctx.font = `${size}px ${FONT_STACKS[tpl.caption.font ?? "display"]}`;
    ctx.fillStyle = tpl.caption.color ?? tpl.ink;
    ctx.textBaseline = "middle";
    drawTracked(ctx, captionText, g.width / 2, footerTop + (g.height - footerTop) / 2, (tpl.caption.tracking ?? 0) * g.width, "center");
    ctx.restore();
  }

  // 5b. the stickers
  for (const mark of tpl.marks) if (mark.kind === "sticker") drawMark(ctx, mark, tpl, g, opts);

  // 6. the locked-design watermark
  if (opts.watermark) {
    ctx.save();
    ctx.translate(g.width / 2, g.height / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.font = `${g.width * 0.12}px ${FONT_STACKS.display}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = 0.17;
    ctx.fillStyle = "#000000";
    const lines = opts.watermark.split("\n");
    lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * g.width * 0.13));
    ctx.restore();
  }

  return g;
}

/** The finished strip as a file the browser can hand to the person. */
export function stripToBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't turn the strip into a file."))), type, quality);
  });
}
