"use client";

import { useMemo, useState } from "react";
import { LAYOUTS, shotsIn, type Layout, type LayoutId } from "@/booth/layouts";
import { FILTERS, type Filter } from "@/booth/filters";
import { TEMPLATES } from "@/templates/templates";
import { CATEGORY_NAMES, type Template, type TemplateCategory } from "@/templates/types";
import type { CellContent } from "@/booth/render";
import { Strip } from "./strip";
import { Star } from "./marks";

const CATEGORIES = Object.keys(CATEGORY_NAMES) as TemplateCategory[];

function Lock() {
  return (
    <span className="absolute right-1 top-1 z-10 rounded-full bg-ink px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-paper">
      $
    </span>
  );
}

/** How many poses, and how they sit on the paper. */
export function LayoutPicker({
  value,
  onChange,
  disabled,
}: {
  value: LayoutId;
  onChange: (id: LayoutId) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="contents">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => onChange(l.id)}
            aria-pressed={value === l.id}
            className={`group flex items-center gap-2.5 border-2 p-2 text-left transition ${
              value === l.id ? "border-ink bg-ink text-paper" : "border-ink/20 bg-sheet hover:border-ink"
            } disabled:opacity-40`}
          >
            <LayoutGlyph layout={l} active={value === l.id} />
            <span className="min-w-0">
              <span className="block truncate font-display text-[11px] uppercase leading-tight">{l.name}</span>
              <span className={`block font-mono text-[10px] ${value === l.id ? "text-paper/60" : "text-ink-soft"}`}>
                {shotsIn(l)} {shotsIn(l) === 1 ? "pose" : "poses"}
              </span>
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A tiny diagram of the layout: boxes where the photos go. */
function LayoutGlyph({ layout, active }: { layout: Layout; active: boolean }) {
  const cells = Array.from({ length: shotsIn(layout) });
  return (
    <span
      aria-hidden
      className={`grid shrink-0 gap-[2px] border p-[3px] ${active ? "border-paper/50" : "border-ink/30"}`}
      style={{
        gridTemplateColumns: `repeat(${layout.cols}, 1fr)`,
        width: 22,
        height: 30,
      }}
    >
      {cells.map((_, i) => (
        <span key={i} className={`block rounded-[1px] ${active ? "bg-paper/80" : "bg-ink/35"}`} />
      ))}
    </span>
  );
}

/** Fifty papers, grouped so you are never scrolling past all of them at once. */
export function TemplatePicker({
  value,
  onChange,
  layout,
  filter,
  shots,
  unlocked,
  onWantPremium,
}: {
  value: string;
  onChange: (id: string) => void;
  layout: Layout;
  filter: Filter;
  shots: CellContent[];
  unlocked: boolean;
  onWantPremium: () => void;
}) {
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  const shown = useMemo(
    () => (category === "all" ? TEMPLATES : TEMPLATES.filter((t) => t.category === category)),
    [category],
  );

  const pick = (t: Template) => {
    onChange(t.id);
    if (t.premium && !unlocked) onWantPremium();
  };

  return (
    <div>
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {(["all", ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            aria-pressed={category === c}
            className={`shrink-0 border-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
              category === c ? "border-ink bg-ink text-paper" : "border-ink/20 bg-sheet text-ink-soft hover:border-ink"
            }`}
          >
            {c === "all" ? `All ${TEMPLATES.length}` : CATEGORY_NAMES[c]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
        {shown.map((t) => {
          const locked = t.premium && !unlocked;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => pick(t)}
              aria-pressed={value === t.id}
              aria-label={`${t.name}${t.premium ? ", paid design" : ""}`}
              className={`relative border-2 p-1 transition ${
                value === t.id ? "border-pink shadow-pink" : "border-ink/15 hover:border-ink"
              }`}
            >
              {locked && <Lock />}
              <span className={locked ? "block opacity-75" : "block"}>
                <Strip
                  layout={layout}
                  template={t}
                  filter={filter}
                  shots={shots}
                  width={150}
                  fit
                  fitMax="max-h-44"
                  alt=""
                />
              </span>
              <span className="mt-1 block truncate font-mono text-[9px] uppercase tracking-wider text-ink-soft">
                {t.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The look of the photographs themselves. */
export function FilterPicker({
  value,
  onChange,
  unlocked,
  onWantPremium,
}: {
  value: string;
  onChange: (id: string) => void;
  unlocked: boolean;
  onWantPremium: () => void;
}) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {FILTERS.map((f) => {
        const locked = f.premium && !unlocked;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              onChange(f.id);
              if (locked) onWantPremium();
            }}
            aria-pressed={value === f.id}
            className={`relative shrink-0 border-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
              value === f.id ? "border-ink bg-ink text-paper" : "border-ink/20 bg-sheet text-ink-soft hover:border-ink"
            }`}
          >
            {f.name}
            {locked && <span className="ml-1 font-bold text-pink">$</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The line printed under the last photo. */
export function CaptionField({ value, onChange, max = 28 }: { value: string; onChange: (v: string) => void; max?: number }) {
  return (
    <label className="block">
      <span className="label mb-1 block">Your line</span>
      <div className="flex items-center gap-2 border-2 border-ink/20 bg-sheet px-2 focus-within:border-ink">
        <Star className="shrink-0 text-pink" size={13} />
        <input
          value={value}
          maxLength={max}
          onChange={(e) => onChange(e.target.value)}
          placeholder="4 poses, 1 song, 2 cities"
          className="w-full bg-transparent py-2 font-display text-sm uppercase outline-none placeholder:font-sans placeholder:normal-case placeholder:text-ink-faint"
        />
        <span className="shrink-0 font-mono text-[10px] text-ink-faint">
          {value.length}/{max}
        </span>
      </div>
    </label>
  );
}
