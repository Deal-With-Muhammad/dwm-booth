"use client";

import { useMemo, useState } from "react";
import { LAYOUTS, shotsIn, type Layout, type LayoutId } from "@/booth/layouts";
import { FILTERS, type Filter } from "@/booth/filters";
import { TEMPLATES } from "@/templates/templates";
import { CATEGORY_NAMES, type Template, type TemplateCategory } from "@/templates/types";
import type { CellContent } from "@/booth/render";
import { Strip } from "./strip";

const CATEGORIES = Object.keys(CATEGORY_NAMES) as TemplateCategory[];

function Lock() {
  return (
    <span className="absolute right-1 top-1 z-10 rounded-[2px] px-1 text-[11px] font-semibold text-y" style={{ background: "color-mix(in oklab, var(--y) 16%, transparent)" }}>
      $4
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
            className={`group flex items-center gap-2.5 border p-2 text-left transition ${
              value === l.id ? "border-ink bg-ink text-cabin" : "border-[var(--hairline)] bg-raised hover:border-ink"
            } disabled:opacity-40`}
          >
            <LayoutGlyph layout={l} active={value === l.id} />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold leading-tight">{l.name}</span>
              <span className={`block meta ${value === l.id ? "text-cabin/70" : "text-ink-2"}`}>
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
      className={`grid shrink-0 gap-[2px] border p-[3px] ${active ? "border-[var(--hairline)]/50" : "border-ink/30"}`}
      style={{
        gridTemplateColumns: `repeat(${layout.cols}, 1fr)`,
        width: 22,
        height: 30,
      }}
    >
      {cells.map((_, i) => (
        <span key={i} className={`block rounded-[1px] ${active ? "bg-cabin/80" : "bg-ink/30"}`} />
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
            className={`shrink-0 border px-2.5 py-1 text-[12px] transition ${
              category === c ? "border-ink bg-ink text-cabin" : "border-[var(--hairline)] bg-raised text-ink-2 hover:border-ink"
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
              className={`relative border p-1 transition ${
                value === t.id ? "border-ink" : "border-[var(--hairline)] hover:border-ink/40"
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
              <span className="mt-1 block truncate text-[12px] text-ink-2">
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
            className={`relative shrink-0 border px-2.5 py-1 text-[12px] transition ${
              value === f.id ? "border-ink bg-ink text-cabin" : "border-[var(--hairline)] bg-raised text-ink-2 hover:border-ink"
            }`}
          >
            {f.name}
            {locked && <span className="ml-1 font-semibold text-y">$4</span>}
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
      <span className="mb-1.5 block text-[13px] text-ink-2">Your line</span>
      <div className="flex items-center gap-2 rounded-[2px] border border-[var(--hairline)] bg-cabin px-3 focus-within:border-[color-mix(in_oklab,var(--ink)_35%,transparent)]">
        <input
          value={value}
          maxLength={max}
          onChange={(e) => onChange(e.target.value)}
          placeholder="4 poses, 1 song, 2 cities"
          className="w-full bg-transparent py-2 text-[15px] outline-none placeholder:text-ink-3"
        />
        <span className="shrink-0 meta text-ink-3">
          {value.length}/{max}
        </span>
      </div>
    </label>
  );
}
