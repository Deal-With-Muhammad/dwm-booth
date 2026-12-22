"use client";

import { jpeg } from "./jpeg";
import type { Photo } from "./takes";

/**
 * The camera, and nothing else.
 *
 * Every frame this produces stays in the page that made it. Nothing here
 * uploads, and there is no code path from a captured frame to our servers.
 */

export interface CameraInfo {
  deviceId: string;
  label: string;
}

/** Plain words for the things that stop a camera from starting. */
export function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "The camera is blocked. Allow it for this site in your browser, then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device.";
  }
  if (name === "NotReadableError") {
    return "Another app is already using the camera. Close it and try again.";
  }
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "The camera needs a secure (https) address. Open the site by its web address and it will work.";
  }
  return "Couldn't start the camera. Try again.";
}

export function cameraSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Asks for the camera. `facing` picks the selfie camera on a phone; a
 * deviceId wins over it when the person has chosen one by hand.
 */
export async function startCamera(opts: { deviceId?: string; facing?: "user" | "environment" } = {}): Promise<MediaStream> {
  const video: MediaTrackConstraints = {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  };
  if (opts.deviceId) video.deviceId = { exact: opts.deviceId };
  else video.facingMode = { ideal: opts.facing ?? "user" };
  return navigator.mediaDevices.getUserMedia({ video, audio: false });
}

/**
 * The cameras we may offer. Labels only exist once permission has been given,
 * so this is worth calling again after the first successful start.
 */
export async function listCameras(): Promise<CameraInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "videoinput")
      .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}` }));
  } catch {
    return [];
  }
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** Bigger than any window on any frame, small enough to send to somebody quickly. */
const LONG_SIDE = 1600;

async function photoFrom(canvas: HTMLCanvasElement): Promise<Photo> {
  return { url: URL.createObjectURL(jpeg(canvas, 0.92)), width: canvas.width, height: canvas.height, source: canvas };
}

function sized(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const k = Math.min(1, LONG_SIDE / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("This browser can't take a picture from the camera.");
  return [c, ctx];
}

/**
 * Takes the picture. `mirrored` keeps it the way it looked on screen, so a
 * heart you aimed at the person beside you still points at them.
 */
export function capture(video: HTMLVideoElement, mirrored: boolean): Promise<Photo> {
  if (!video.videoWidth) return Promise.reject(new Error("The camera isn't ready yet. Give it a second."));
  const [c, ctx] = sized(video.videoWidth, video.videoHeight);
  if (mirrored) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return photoFrom(c);
}

/** A picture somebody already has, chosen from their phone. It is read here and goes nowhere. */
export async function photoFromFile(file: Blob): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("That file isn't a picture this browser can open."));
      img.src = url;
    });
    const [c, ctx] = sized(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return await photoFrom(c);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The picture as bytes, for the other person's browser. */
export async function photoBytes(photo: Photo): Promise<ArrayBuffer> {
  return (await fetch(photo.url)).arrayBuffer();
}

export function photoFromBytes(bytes: ArrayBuffer): Promise<Photo> {
  return photoFromFile(new Blob([bytes], { type: "image/jpeg" }));
}

/**
 * A camera that isn't one, for `/booth?demo=friends`: it plays through the
 * sample photos, so the booth can be filmed or tested without a webcam.
 */
export async function demoStream(cast: string): Promise<MediaStream> {
  const name = /^(friends|couple|gran|uni|her|him)$/.test(cast) ? cast : "friends";
  const pics = await Promise.all(
    [1, 2, 3, 4].map(
      (n) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = `/people/${name}-${n}.webp`;
        }),
    ),
  );
  const c = document.createElement("canvas");
  c.width = c.height = 720;
  const ctx = c.getContext("2d")!;
  const started = performance.now();
  const draw = () => {
    const t = (performance.now() - started) / 1000;
    const k = 1.03 + Math.sin(t * 1.3) * 0.012;
    ctx.save();
    // The stage mirrors a front camera, so play it mirrored to come out right.
    ctx.translate(720, 0);
    ctx.scale(-1, 1);
    ctx.translate(360 + Math.sin(t) * 5, 360);
    ctx.scale(k, k);
    ctx.drawImage(pics[Math.floor(t / 1.6) % 4]!, -360, -360, 720, 720);
    ctx.restore();
  };
  draw();
  const timer = setInterval(draw, 50);
  const stream = c.captureStream(20);
  for (const track of stream.getTracks()) {
    const stop = track.stop.bind(track);
    track.stop = () => {
      clearInterval(timer);
      stop();
    };
  }
  return stream;
}
