import { describe, expect, it } from "vitest";
import { TEMPLATES, TEMPLATE_BY_ID, templateOrDefault } from "@/templates/templates";
import { LAYOUTS, LAYOUT_BY_ID, geometryFor, layoutOrThrow } from "@/booth/layouts";
import { STICKERS } from "@/booth/stickers";
import { CATEGORY_NAMES, CATEGORY_ORDER } from "@/templates/types";
import { existsSync } from "node:fs";
import { FILTERS, FILTER_BY_ID } from "@/booth/filters";
import type { Mark, Paint } from "@/templates/types";

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** Every colour a template names, wherever it hides. */
function coloursOf(paint: Paint, marks: Mark[], rest: (string | undefined)[]): string[] {
  const out: string[] = typeof paint === "string" ? [paint] : [paint.from, paint.to];
  for (const mark of marks) if ("color" in mark && mark.color) out.push(mark.color);
  for (const c of rest) if (c) out.push(c);
  return out;
}

describe("the fifty templates", () => {
  it("there are fifty of them", () => {
    expect(TEMPLATES).toHaveLength(50);
  });

  it("every id is unique", () => {
    const ids = TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every name is unique, so the picker is never ambiguous", () => {
    const names = TEMPLATES.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });

  // This is the test that would have caught a colour typed as "#9c9membrane".
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s uses only real colours", (_id, t) => {
    const colours = coloursOf(t.paper, t.marks, [
      t.ink,
      t.accent,
      t.cell.empty,
      t.cell.border?.color,
      t.caption?.color,
    ]);
    for (const c of colours) expect(c, `${t.id}: ${c}`).toMatch(HEX);
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s points at layouts and filters that exist", (_id, t) => {
    if (t.fits !== "any") for (const l of t.fits) expect(LAYOUT_BY_ID.has(l), `${t.id} fits ${l}`).toBe(true);
    if (t.suggestedFilter) expect(FILTER_BY_ID.has(t.suggestedFilter), `${t.id} wants ${t.suggestedFilter}`).toBe(true);
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s keeps every mark on the paper", (_id, t) => {
    for (const mark of t.marks) {
      if (!("at" in mark)) continue;
      expect(mark.at.x, `${t.id} x`).toBeGreaterThanOrEqual(0);
      expect(mark.at.x, `${t.id} x`).toBeLessThanOrEqual(1);
      expect(mark.at.y, `${t.id} y`).toBeGreaterThanOrEqual(0);
      expect(mark.at.y, `${t.id} y`).toBeLessThanOrEqual(1);
    }
  });

  it("the free and paid split is the one the site advertises", () => {
    expect(TEMPLATES.filter((t) => !t.premium)).toHaveLength(38);
    expect(TEMPLATES.filter((t) => t.premium)).toHaveLength(12);
  });

  it("every design belongs to one of the eight sets, and every set is used", () => {
    const sets = new Set(TEMPLATES.map((t) => t.category));
    for (const c of sets) expect(CATEGORY_NAMES[c], `${c} has no name`).toBeTruthy();
    for (const c of CATEGORY_ORDER) expect(sets.has(c), `${c} has no designs`).toBe(true);
    expect(CATEGORY_ORDER).toHaveLength(Object.keys(CATEGORY_NAMES).length);
  });

  it("no design is named with a bare adjective", () => {
    // A name has to say what the design refers to. "Midnight" and "Neon" do not.
    const banned = /^(midnight|arcade|neon|disco|acid|siren|electric|tangerine|blackout|sage|blush|oat|linen|slate|sweetheart|honeymoon|valentine|vivid|dreamy)$/i;
    for (const t of TEMPLATES) expect(banned.test(t.name.trim()), `${t.name}`).toBe(false);
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s only asks for stickers that exist", (_id, t) => {
    for (const mark of t.marks) {
      if (mark.kind !== "sticker") continue;
      expect(STICKERS as readonly string[], `${t.id} wants ${mark.id}`).toContain(mark.id);
      expect(existsSync(`public/stickers/${mark.id}.webp`), `public/stickers/${mark.id}.webp missing`).toBe(true);
    }
  });

  // Ornament belongs in the margins, the gutters and the caption band. A
  // sticker planted in the middle of the sheet is a sticker across a face.
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s keeps its stickers out of the faces", (_id, t) => {
    const layout = layoutOrThrow("strip-4");
    const g = geometryFor(layout, 1000);
    const marginX = g.padding / g.width;
    const marginY = g.padding / g.height;
    const captionTop = 1 - (g.footer + g.padding) / g.height;

    for (const mark of t.marks) {
      if (mark.kind !== "sticker") continue;
      const { x, y } = mark.at;
      const inMarginColumn = x <= marginX * 1.9 || x >= 1 - marginX * 1.9;
      const aboveTheCells = y <= marginY * 1.6;
      const inCaptionBand = y >= captionTop;
      expect(
        inMarginColumn || aboveTheCells || inCaptionBand,
        `${t.id}: sticker ${mark.id} at ${x},${y} sits over the photographs`,
      ).toBe(true);
    }
  });

  it("the sticker set earns its name", () => {
    const club = TEMPLATES.filter((t) => t.category === "stickers");
    expect(club.length).toBeGreaterThanOrEqual(8);
    for (const t of club) {
      const n = t.marks.filter((m) => m.kind === "sticker").length;
      expect(n, `${t.id} has only ${n} stickers`).toBeGreaterThanOrEqual(4);
    }
  });

  it("an unknown id falls back rather than throwing", () => {
    expect(templateOrDefault("no-such-design")).toBe(TEMPLATES[0]);
    expect(templateOrDefault(undefined)).toBe(TEMPLATES[0]);
    expect(TEMPLATE_BY_ID.get("flush-white")?.name).toBe("Flush white");
  });
});

describe("filters", () => {
  it("have unique ids and a plain first choice", () => {
    const ids = FILTERS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(FILTERS[0]!.css).toBe("");
  });

  it("the free and paid split is the one the site advertises", () => {
    expect(FILTERS.filter((f) => !f.premium)).toHaveLength(11);
    expect(FILTERS.filter((f) => f.premium)).toHaveLength(4);
  });

  it("every wash names a real colour", () => {
    for (const f of FILTERS) if (f.wash) expect(f.wash.color, f.id).toMatch(HEX);
  });
});

describe("layouts", () => {
  it("have unique ids", () => {
    const ids = LAYOUTS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
