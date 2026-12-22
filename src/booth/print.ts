"use client";

import { jpeg } from "./jpeg";
import { overlaySrc, type Frame, type Slot } from "@/frames/frames";
import { applyLook, type Look } from "./looks";
import type { Cell, Photo } from "./takes";

/**
 * Makes the picture you keep.
 *
 * The screen shows photos behind a cut-out; this draws the same photos behind
 * the same cut-out at full size, using the same placement, so what is saved is
 * what was on the screen.
 */

/** Photos run a hair past the edge of their window, so no gap shows at the cut. */
export const BLEED = 0.004;
/** Where a photo too tall for its window is cropped: a little above the middle, where faces are. */
export const FACE = 0.42;

export interface Paper {
  colour: string;
  /** The line under a plain strip. */
  caption: string;
}

export const PAPERS: { name: string; colour: string }[] = [
  { name: "White", colour: "#ffffff" },
  { name: "Black", colour: "#161616" },
  { name: "Cream", colour: "#f3ead8" },
  { name: "Pink", colour: "#f4b8c5" },
  { name: "Red", colour: "#c3272b" },
  { name: "Butter", colour: "#f5d76b" },
  { name: "Sky", colour: "#a9cbe6" },
  { name: "Navy", colour: "#1f2f52" },
];

export function inkOn(colour: string): string {
  const n = parseInt(colour.slice(1), 16);
  const light = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return light > 140 ? "#161616" : "#ffffff";
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("This browser can't make the picture.");
  return [c, ctx];
}

/** A plain strip's paper, with its windows cut out, so it is used exactly like a scene. */
export function plainOverlay(frame: Frame, paper: Paper, width = frame.size[0]): HTMLCanvasElement {
  const [W, H] = [width, (width * frame.size[1]) / frame.size[0]];
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = paper.colour;
  ctx.fillRect(0, 0, W, H);
  for (const s of frame.slots) ctx.clearRect((s.x - s.w / 2) * W, (s.y - s.h / 2) * H, s.w * W, s.h * H);
  const last = frame.slots[frame.slots.length - 1]!;
  const top = (last.y + last.h / 2) * H;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  ctx.fillStyle = inkOn(paper.colour);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = W * (frame.size[0] > 1000 ? 0.036 : 0.05);
  ctx.font = `600 ${size}px ${family}`;
  const room = W * 0.86;
  const wide = ctx.measureText(paper.caption).width;
  if (wide > room) {
    size *= room / wide;
    ctx.font = `600 ${size}px ${family}`;
  }
  ctx.fillText(paper.caption, W / 2, top + (H - top) / 2);
  return c;
}

const loaded = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = loaded.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      // Unpacked before it is needed, so drawing it doesn't stall the page.
      img.onload = () => void img.decode().catch(() => {}).then(() => resolve(img));
      img.onerror = () => {
        loaded.delete(src);
        reject(new Error("That frame didn't load. Check your connection and try again."));
      };
      img.src = src;
    });
    loaded.set(src, p);
  }
  return p;
}

/** One photo, cropped to fill w by h, with the look applied. */
function fitted(photo: Photo, w: number, h: number, look: Look, flip: boolean): HTMLCanvasElement {
  const [c, ctx] = canvas(w, h);
  const k = Math.max(c.width / photo.width, c.height / photo.height);
  const [dw, dh] = [photo.width * k, photo.height * k];
  if (flip) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo.source, (c.width - dw) / 2, (c.height - dh) * FACE, dw, dh);
  if (look.steps.length) {
    const px = ctx.getImageData(0, 0, c.width, c.height);
    applyLook(px.data, look);
    ctx.putImageData(px, 0, 0);
  }
  return c;
}

function drawCell(ctx: CanvasRenderingContext2D, s: Slot, cell: Cell, W: number, H: number, look: Look, flip: boolean) {
  const w = (s.w + BLEED) * W;
  const h = (s.h + BLEED) * H;
  ctx.save();
  ctx.translate(s.x * W, s.y * H);
  ctx.rotate((s.r * Math.PI) / 180);
  ctx.fillStyle = "#d9d9d9";
  ctx.fillRect(-w / 2, -h / 2, w, h);
  if (cell.kind === "one") {
    if (cell.photo) ctx.drawImage(fitted(cell.photo, w, h, look, flip), -w / 2, -h / 2, w, h);
  } else {
    const [a, b] = flip ? [cell.right, cell.left] : [cell.left, cell.right];
    if (a) ctx.drawImage(fitted(a, w / 2, h, look, flip), -w / 2, -h / 2, w / 2, h);
    if (b) ctx.drawImage(fitted(b, w / 2, h, look, flip), 0, -h / 2, w / 2, h);
  }
  ctx.restore();
}

export interface PrintOptions {
  frame: Frame;
  cells: Cell[];
  look: Look;
  paper: Paper;
  /** Turn every photo left to right. */
  flip: boolean;
  /** Said faintly across a paid frame that has not been bought. */
  mark?: string;
}

export async function printFrame({ frame, cells, look, paper, flip, mark }: PrintOptions): Promise<HTMLCanvasElement> {
  const [W, H] = frame.size;
  const over = frame.plain ? plainOverlay(frame, paper) : await loadImage(overlaySrc(frame));
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, W, H);
  frame.slots.forEach((s, i) => drawCell(ctx, s, cells[i] ?? { kind: "one", photo: null }, W, H, look, flip));
  ctx.drawImage(over, 0, 0, W, H);
  if (mark) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 8;
    ctx.font = `700 ${W * 0.05}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
    ctx.textAlign = "center";
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.5);
    for (let y = -3; y <= 3; y++) ctx.fillText(`${mark}      ${mark}      ${mark}`, 0, y * H * 0.17);
    ctx.restore();
  }
  return c;
}

export async function toFile(c: HTMLCanvasElement, name: string): Promise<File> {
  return new File([jpeg(c, 0.93)], name, { type: "image/jpeg" });
}
