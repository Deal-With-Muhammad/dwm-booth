import { describe, expect, it } from "vitest";
import { TEMPLATES, TEMPLATE_BY_ID, templateOrDefault } from "@/templates/templates";
import { LAYOUTS, LAYOUT_BY_ID } from "@/booth/layouts";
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

  it("an unknown id falls back rather than throwing", () => {
    expect(templateOrDefault("no-such-design")).toBe(TEMPLATES[0]);
    expect(templateOrDefault(undefined)).toBe(TEMPLATES[0]);
    expect(TEMPLATE_BY_ID.get("midnight")?.name).toBe("Midnight");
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
