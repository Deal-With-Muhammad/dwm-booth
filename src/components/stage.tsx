"use client";

import { useEffect, useRef } from "react";
import type { Phase } from "@/client/use-booth";
import type { Filter } from "@/booth/filters";
import { previewCss } from "@/booth/filters";
import { Star } from "./marks";

/**
 * What you look at while you pose: the live camera, the number counting down,
 * and the flash. The picture is mirrored here on purpose — you expect to see
 * yourself the way a mirror shows you — but the printed strip is not, so any
 * writing in shot comes out the right way round.
 */
export function Stage({
  videoRef,
  phase,
  count,
  index,
  total,
  filter,
  remote,
  partnerName,
  className = "",
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  phase: Phase;
  count: number;
  index: number;
  total: number;
  filter: Filter;
  /** The other person's camera, when two are linked. */
  remote?: MediaStream | null;
  partnerName?: string | null;
  className?: string;
}) {
  const remoteRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = remoteRef.current;
    if (!v) return;
    v.srcObject = remote ?? null;
    if (remote) void v.play().catch(() => {});
  }, [remote]);

  const css = previewCss(filter);

  return (
    <div className={`relative overflow-hidden border-2 border-ink bg-strip ${className}`}>
      <div className={remote ? "grid grid-cols-2 gap-px bg-ink" : ""}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Your camera"
          className="block aspect-[4/3] w-full scale-x-[-1] object-cover"
          style={{ filter: css }}
        />
        {remote && (
          <video
            ref={remoteRef}
            playsInline
            autoPlay
            aria-label={partnerName ? `${partnerName}'s camera` : "Their camera"}
            className="block aspect-[4/3] w-full scale-x-[-1] object-cover"
            style={{ filter: css }}
          />
        )}
      </div>

      {/* Which shot we are on. */}
      <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`block size-1.5 rounded-full ${
              i < index ? "bg-pink" : i === index && phase !== "idle" ? "bg-paper" : "bg-paper/35"
            }`}
          />
        ))}
      </div>

      {remote && (
        <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 bg-ink/70 px-1.5 py-0.5">
          <Star className="text-pink" size={9} />
          <span className="font-mono text-[9px] uppercase tracking-wider text-paper">Linked</span>
        </div>
      )}

      {/* The countdown. */}
      {phase === "counting" && count > 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span key={count} className="tick display text-[22vw] leading-none text-paper drop-shadow-[0_4px_0_rgba(0,0,0,0.35)] sm:text-[9rem]">
            {count}
          </span>
        </div>
      )}

      {/* Say cheese. */}
      {phase === "counting" && count === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="display bg-pink px-3 py-1 text-2xl text-white">Hold it</span>
        </div>
      )}

      {/* The flash. */}
      {phase === "flash" && <div className="flash pointer-events-none absolute inset-0 bg-white" />}
    </div>
  );
}
