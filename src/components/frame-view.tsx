"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { overlaySrc, type Frame } from "@/frames/frames";
import { BLEED, FACE, plainOverlay, type Paper } from "@/booth/print";
import type { Cell, Photo } from "@/booth/takes";

/** What is behind a window right now. */
export type Pane = Cell | { kind: "live"; stream: MediaStream } | { kind: "live-two"; left: MediaStream | null; right: MediaStream | null };

const POSITION = `50% ${FACE * 100}%`;

export function LiveVideo({ stream, mirrored, css, className = "" }: { stream: MediaStream | null; mirrored: boolean; css: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (v.srcObject !== stream) v.srcObject = stream;
    if (stream) void v.play().catch(() => {});
  }, [stream]);
  return (
    <video
      ref={ref}
      muted
      playsInline
      autoPlay
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
      style={{ filter: css, transform: mirrored ? "scaleX(-1)" : undefined, objectPosition: POSITION }}
    />
  );
}

function Still({ photo, css, flip }: { photo: Photo | null; css: string; flip: boolean }) {
  if (!photo) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.url}
      alt=""
      draggable={false}
      className="absolute inset-0 h-full w-full object-cover"
      style={{ filter: css, transform: flip ? "scaleX(-1)" : undefined, objectPosition: POSITION }}
    />
  );
}

/** The address of a plain strip's paper, redrawn when its colour or words change. */
function usePlainOverlay(frame: Frame, paper: Paper, small: boolean): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!frame.plain) return setSrc(null);
    let live = true;
    const draw = () => live && setSrc(plainOverlay(frame, paper, small ? 240 : frame.size[0]).toDataURL("image/png"));
    draw();
    void document.fonts?.ready.then(draw);
    return () => {
      live = false;
    };
  }, [frame, paper, small]);
  return src;
}

/**
 * A frame with things behind its windows: live cameras, photos, or both. It
 * fills the width it is given. Everything is placed by the same fractions the
 * saved picture uses (src/booth/print.ts).
 */
export function FrameView({
  frame,
  panes,
  css = "none",
  paper,
  flip = false,
  mirrored = true,
  small = false,
  dim,
  onPick,
  picked,
}: {
  frame: Frame;
  panes: Pane[];
  css?: string;
  paper: Paper;
  flip?: boolean;
  /** Front cameras are shown as a mirror. */
  mirrored?: boolean;
  small?: boolean;
  /** Windows to hold back while another one is being shot. */
  dim?: (slot: number) => boolean;
  onPick?: (slot: number) => void;
  picked?: number[];
}) {
  const plain = usePlainOverlay(frame, paper, small);
  const src = frame.plain ? plain : overlaySrc(frame, small);
  const boxes = useMemo(
    () =>
      frame.slots.map((s) => ({
        left: `${(s.x - (s.w + BLEED) / 2) * 100}%`,
        top: `${(s.y - (s.h + BLEED) / 2) * 100}%`,
        width: `${(s.w + BLEED) * 100}%`,
        height: `${(s.h + BLEED) * 100}%`,
        transform: s.r ? `rotate(${s.r}deg)` : undefined,
      })),
    [frame],
  );
  return (
    <div className="relative w-full select-none overflow-hidden" style={{ aspectRatio: `${frame.size[0]} / ${frame.size[1]}` }}>
      {boxes.map((box, i) => {
        const pane = panes[i];
        return (
          <div key={i} className="absolute overflow-hidden bg-[#d9d9d9]" style={box}>
            {pane?.kind === "live" && <LiveVideo stream={pane.stream} mirrored={mirrored} css={css} />}
            {pane?.kind === "live-two" && (
              <>
                <div className="absolute inset-y-0 left-0 w-[50.4%] overflow-hidden"><LiveVideo stream={pane.left} mirrored={mirrored} css={css} /></div>
                <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden"><LiveVideo stream={pane.right} mirrored={mirrored} css={css} /></div>
              </>
            )}
            {pane?.kind === "one" && <Still photo={pane.photo} css={css} flip={flip} />}
            {pane?.kind === "two" && (
              <>
                <div className="absolute inset-y-0 left-0 w-[50.4%] overflow-hidden"><Still photo={flip ? pane.right : pane.left} css={css} flip={flip} /></div>
                <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden"><Still photo={flip ? pane.left : pane.right} css={css} flip={flip} /></div>
              </>
            )}
            <div className={`absolute inset-0 bg-black transition-opacity duration-300 ${dim?.(i) ? "opacity-55" : "opacity-0"}`} />
          </div>
        );
      })}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full" />
      )}
      {onPick &&
        boxes.map((box, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Photo ${i + 1}: retake`}
            aria-pressed={picked?.includes(i) ?? false}
            onClick={() => onPick(i)}
            className={`absolute cursor-pointer outline-offset-2 transition-shadow ${picked?.includes(i) ? "shadow-[inset_0_0_0_3px_#fff,0_0_0_2px_#111]" : "hover:shadow-[inset_0_0_0_3px_rgba(255,255,255,.75)]"}`}
            style={box}
          />
        ))}
    </div>
  );
}
