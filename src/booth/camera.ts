"use client";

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

/**
 * One frame, lifted out of the live picture.
 *
 * `createImageBitmap` keeps it off the main thread where the browser allows
 * it; the canvas fallback covers the rest. Either way the result is a plain
 * picture living in this tab's memory.
 */
export async function grabFrame(video: HTMLVideoElement): Promise<ImageBitmap | HTMLCanvasElement> {
  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("The camera hasn't warmed up yet. Give it a second.");
  }
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(video);
    } catch {
      /* fall through to the canvas */
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot take a picture from the camera.");
  ctx.drawImage(video, 0, 0);
  return canvas;
}

/**
 * A captured frame, small enough to hand to the other person over the direct
 * connection between the two browsers. Quality is deliberately high: it has
 * to survive being printed, and nothing is paying for bandwidth but them.
 */
export async function frameToBytes(frame: CanvasImageSource & { width: number; height: number }, maxWidth = 1280, quality = 0.86): Promise<ArrayBuffer> {
  const scale = Math.min(1, maxWidth / frame.width);
  const w = Math.round(frame.width * scale);
  const h = Math.round(frame.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare the picture to send.");
  ctx.drawImage(frame, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Couldn't prepare the picture to send.");
  return blob.arrayBuffer();
}

/** The other way round: bytes that arrived over the direct connection. */
export async function bytesToFrame(bytes: ArrayBuffer): Promise<ImageBitmap | HTMLImageElement> {
  const blob = new Blob([bytes], { type: "image/jpeg" });
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(blob);
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The picture that arrived couldn't be read."));
      img.src = url;
    });
    return img;
  } finally {
    // The decoded picture no longer needs the blob behind it.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
