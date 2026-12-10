"use client";

/**
 * Stand-in photographs, for showing a design before anyone has posed.
 *
 * Deliberately a silhouette on a wash of colour: enough of a person for the
 * frame to read as a portrait, nowhere near enough to be mistaken for one.
 * Nobody's face is used to advertise this.
 */

const WASHES: [string, string][] = [
  ["#ffd9c0", "#ff9c7a"],
  ["#cfe0ff", "#8fa9e0"],
  ["#ffe7a8", "#ffbf6b"],
  ["#d9f0e2", "#8fc7ad"],
  ["#f3d8ff", "#c79ae0"],
  ["#ffd2dd", "#ff9bb2"],
];

export function placeholderFrame(seed: number, width = 480, height = 360): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const [from, to] = WASHES[seed % WASHES.length]!;
  const bg = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bg.addColorStop(0, from);
  bg.addColorStop(1, to);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // A soft light behind the shoulder, so it is not a flat rectangle.
  const glow = ctx.createRadialGradient(width * 0.68, height * 0.26, 0, width * 0.68, height * 0.26, width * 0.5);
  glow.addColorStop(0, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Head and shoulders.
  const cx = width * (0.46 + ((seed % 3) - 1) * 0.06);
  const headR = height * 0.17;
  const headY = height * 0.38;
  ctx.fillStyle = "rgba(32,24,20,0.42)";
  ctx.beginPath();
  ctx.ellipse(cx, headY, headR * 0.86, headR, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - headR * 2.1, height);
  ctx.quadraticCurveTo(cx - headR * 1.5, headY + headR * 1.25, cx, headY + headR * 1.2);
  ctx.quadraticCurveTo(cx + headR * 1.5, headY + headR * 1.25, cx + headR * 2.1, height);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

/** A whole strip's worth, so each window differs a little. */
export function placeholderShots(count: number, offset = 0): HTMLCanvasElement[] {
  return Array.from({ length: count }, (_, i) => placeholderFrame(i + offset));
}
