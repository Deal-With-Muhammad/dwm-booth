"use client";

import { useEffect, useRef, useState } from "react";
import { renderStrip, type CellContent, type RenderOptions } from "@/booth/render";
import { onPaperLoad } from "@/booth/paper";
import { onStickerLoad } from "@/booth/stickers";
import type { Layout } from "@/booth/layouts";
import type { Filter } from "@/booth/filters";
import type { Template } from "@/templates/types";

/**
 * The strip, drawn live.
 *
 * It redraws whenever anything about the design changes, at whatever width it
 * has been given. The downloaded picture comes from the same function at a
 * bigger width, so what you are looking at is exactly what you will get.
 */
export function Strip({
  layout,
  template,
  filter,
  shots,
  mirror,
  caption,
  code,
  watermark,
  width = 640,
  fit = false,
  fitMax,
  className = "",
  alt = "Your photo strip",
}: {
  layout: Layout;
  template: Template;
  filter: Filter;
  shots: CellContent[];
  mirror?: boolean;
  caption?: string;
  code?: string;
  watermark?: string;
  /** Drawing width in pixels. The element itself scales to its container. */
  width?: number;
  /** Size to the height available rather than the width, so a tall strip still fits on screen. */
  fit?: boolean;
  /** The height ceiling when fitting. A Tailwind max-height class. */
  fitMax?: string;
  className?: string;
  alt?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1 / 3);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const opts: RenderOptions = { layout, template, filter, shots, width, mirror, caption, code, watermark };
    let cancelled = false;

    const draw = () => {
      if (cancelled || !ref.current) return;
      try {
        const g = renderStrip(ref.current, opts);
        setRatio(g.width / g.height);
      } catch (err) {
        // A browser that cannot draw gets an empty frame rather than a crash —
        // but it says so, because a silently blank strip is impossible to debug.
        console.error("[booth] could not draw the strip", err);
      }
    };

    // Fonts arrive after the first paint; the caption would print in a
    // fallback face if we drew only once.
    draw();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(draw);
    }
    // The card stock arrives over the network; redraw once it lands.
    const offPaper = onPaperLoad(draw);
    const offSticker = onStickerLoad(draw);
    return () => {
      cancelled = true;
      offPaper();
      offSticker();
    };
  }, [layout, template, filter, shots, width, mirror, caption, code, watermark]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={alt}
      className={`${fit ? `mx-auto block w-auto max-w-full ${fitMax ?? "max-h-[66vh]"}` : "block h-auto w-full max-w-full"} ${className}`}
      style={{ aspectRatio: String(ratio) }}
    />
  );
}
