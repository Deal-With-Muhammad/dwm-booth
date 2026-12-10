"use client";

import { useEffect, useMemo, useState } from "react";
import { layoutOrThrow, shotsIn, type LayoutId } from "@/booth/layouts";
import { filterOrDefault } from "@/booth/filters";
import { templateOrDefault } from "@/templates/templates";
import { placeholderShots } from "@/booth/placeholder";
import type { CellContent } from "@/booth/render";
import { Strip } from "./strip";

/** A strip filled with stand-in frames, for showing a design off. */
export function SampleStrip({
  template,
  layout = "strip-4",
  filter,
  caption,
  width = 420,
  seed = 0,
  className = "",
}: {
  template: string;
  layout?: LayoutId;
  filter?: string;
  caption?: string;
  width?: number;
  seed?: number;
  className?: string;
}) {
  const l = useMemo(() => layoutOrThrow(layout), [layout]);
  const t = useMemo(() => templateOrDefault(template), [template]);
  const f = useMemo(() => filterOrDefault(filter ?? t.suggestedFilter), [filter, t]);
  const [shots, setShots] = useState<CellContent[]>([]);

  // Canvases can only be made in the browser, so the first paint is the paper
  // on its own and the frames arrive a tick later.
  useEffect(() => {
    setShots(placeholderShots(shotsIn(l), seed));
  }, [l, seed]);

  return (
    <Strip
      layout={l}
      template={t}
      filter={f}
      shots={shots}
      caption={caption}
      width={width}
      className={className}
      alt={`A photo strip on the ${t.name} design`}
    />
  );
}
