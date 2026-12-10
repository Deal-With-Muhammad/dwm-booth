"use client";

import { useEffect, useMemo, useState } from "react";
import { layoutOrThrow, shotsIn, type LayoutId } from "@/booth/layouts";
import { filterOrDefault } from "@/booth/filters";
import { templateOrDefault } from "@/templates/templates";
import { sampleShots } from "@/booth/samples";
import type { CellContent } from "@/booth/render";
import { Strip } from "./strip";

/** A strip filled with real sample photographs, for showing a design off. */
export function SampleStrip({
  template,
  layout = "strip-4",
  filter,
  caption,
  width = 420,
  seed = 0,
  solo = false,
  fitMax,
  className = "",
}: {
  template: string;
  layout?: LayoutId;
  filter?: string;
  caption?: string;
  width?: number;
  /** Walks the sample list, so two strips side by side hold different faces. */
  seed?: number;
  /** Use single-person shots only — for previewing the two-people-split layout. */
  solo?: boolean;
  /** A Tailwind max-height class, when the strip must fit a row rather than fill it. */
  fitMax?: string;
  className?: string;
}) {
  const l = useMemo(() => layoutOrThrow(layout), [layout]);
  const t = useMemo(() => templateOrDefault(template), [template]);
  const f = useMemo(() => filterOrDefault(filter ?? t.suggestedFilter), [filter, t]);
  const [shots, setShots] = useState<CellContent[]>([]);

  useEffect(() => {
    let live = true;
    void sampleShots(shotsIn(l), seed, solo)
      .then((imgs) => {
        if (live) setShots(imgs);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [l, seed, solo]);

  return (
    <Strip
      layout={l}
      template={t}
      filter={f}
      shots={shots}
      caption={caption}
      width={width}
      fit={!!fitMax}
      fitMax={fitMax}
      className={className}
      alt={`A photo strip on the ${t.name} design`}
    />
  );
}
