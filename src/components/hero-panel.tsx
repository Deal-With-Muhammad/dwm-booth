"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cameraError, cameraSupported, startCamera, stopStream } from "@/booth/camera";
import { geometryFor, layoutOrThrow } from "@/booth/layouts";
import { SampleStrip } from "./samples";

/**
 * The hero is the booth itself, not a picture of one.
 *
 * It opens showing a finished strip, because that is what you came to see. Ask
 * for the camera and the same card becomes the live stage, with the real cell
 * row underneath it, at the real layout's real proportions.
 */
export function HeroPanel() {
  const [state, setState] = useState<"strip" | "live" | "blocked">("strip");
  const [error, setError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const layout = layoutOrThrow("strip-4");
  const cell = geometryFor(layout, 100);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => {});
  }, [stream, state]);

  useEffect(() => () => stopStream(stream), [stream]);

  const wake = async () => {
    if (!cameraSupported()) {
      setError("This browser can't reach a camera.");
      setState("blocked");
      return;
    }
    try {
      const s = await startCamera();
      setStream(s);
      setState("live");
      setError(null);
    } catch (e) {
      setError(cameraError(e));
      setState("blocked");
    }
  };

  return (
    <div className="panel p-4">
      {/* the stage */}
      <div className="relative overflow-hidden rounded-[8px] bg-cabin" style={{ aspectRatio: "4 / 3" }}>
        {state === "live" ? (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Your camera"
            className="h-full w-full scale-x-[-1] object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center gap-3 p-5">
            {[
              { id: "sticker-club", seed: 2, tilt: "-2deg", drop: "6px" },
              { id: "flush-black", seed: 6, tilt: "0deg", drop: "0px" },
              { id: "colour-negative", seed: 10, tilt: "2.5deg", drop: "10px" },
            ].map((s2) => (
              <span
                key={s2.id}
                className="block w-[21%] origin-center"
                style={{ rotate: s2.tilt, translate: `0 ${s2.drop}` }}
              >
                <SampleStrip template={s2.id} seed={s2.seed} width={260} />
              </span>
            ))}
          </div>
        )}

      </div>

      {/* the band: real values, and the one control that changes what is above it */}
      <div className="flex h-10 items-center justify-between">
        <span className="meta">0 / 4</span>
        {state === "live" ? (
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            <span aria-hidden className="live-dot block size-1.5 rounded-full bg-m" />
            Camera on
          </span>
        ) : (
          <button type="button" onClick={wake} className="text-[13px] text-ink-2 transition hover:text-ink">
            Use my camera
          </button>
        )}
      </div>

      {/* the real cells, at the real layout's proportions */}
      <div className="flex gap-[6px]">
        {cell.cells.map((c, i) => (
          <div
            key={i}
            className="flex flex-1 items-center justify-center rounded-[2px]"
            style={{
              aspectRatio: `${c.w} / ${c.h}`,
              background: "color-mix(in oklab, var(--ink) 6%, transparent)",
              boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--ink) 14%, transparent)",
            }}
          >
            <span className="meta text-[11px]">{i + 1} / 4</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <Link href="/booth" className="btn whitespace-nowrap text-center sm:flex-1">
          Take 4 shots
        </Link>
        <Link
          href="/booth"
          className="whitespace-nowrap text-center text-[15px] text-ink-2 transition hover:text-ink"
        >
          Shoot with someone else
        </Link>
      </div>

      {error && <p className="meta mt-2 text-m">{error}</p>}
    </div>
  );
}
