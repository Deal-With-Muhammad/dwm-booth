import { describe, expect, it } from "vitest";
import { LAYOUTS, geometryFor, layoutOrThrow, shotsIn } from "@/booth/layouts";

describe("where the photos sit", () => {
  it.each(LAYOUTS.map((l) => [l.id, l] as const))("%s puts one window per pose", (_id, layout) => {
    const g = geometryFor(layout, 1200);
    expect(g.cells).toHaveLength(shotsIn(layout));
  });

  it.each(LAYOUTS.map((l) => [l.id, l] as const))("%s keeps every window inside the paper", (_id, layout) => {
    const g = geometryFor(layout, 1200);
    for (const c of g.cells) {
      expect(c.x).toBeGreaterThanOrEqual(g.padding - 0.001);
      expect(c.y).toBeGreaterThanOrEqual(g.padding - 0.001);
      expect(c.x + c.w).toBeLessThanOrEqual(g.width - g.padding + 0.001);
      // The footer is the room left under the last row for the caption.
      expect(c.y + c.h).toBeLessThanOrEqual(g.height - g.padding - g.footer + 0.001);
    }
  });

  it.each(LAYOUTS.map((l) => [l.id, l] as const))("%s never overlaps two windows", (_id, layout) => {
    const g = geometryFor(layout, 1200);
    for (let i = 0; i < g.cells.length; i++) {
      for (let j = i + 1; j < g.cells.length; j++) {
        const a = g.cells[i]!;
        const b = g.cells[j]!;
        const apart =
          a.x + a.w <= b.x + 0.001 || b.x + b.w <= a.x + 0.001 || a.y + a.h <= b.y + 0.001 || b.y + b.h <= a.y + 0.001;
        expect(apart, `${layout.id}: window ${i} overlaps ${j}`).toBe(true);
      }
    }
  });

  // This is what lets the preview and the download be the same picture.
  it.each(LAYOUTS.map((l) => [l.id, l] as const))("%s scales without changing shape", (_id, layout) => {
    const small = geometryFor(layout, 300);
    const large = geometryFor(layout, 1800);
    expect(small.width / small.height).toBeCloseTo(large.width / large.height, 6);
    small.cells.forEach((cell, i) => {
      const big = large.cells[i]!;
      expect(cell.x / small.width).toBeCloseTo(big.x / large.width, 6);
      expect(cell.y / small.height).toBeCloseTo(big.y / large.height, 6);
      expect(cell.w / small.width).toBeCloseTo(big.w / large.width, 6);
    });
  });

  it("the classic strip is about twice as tall as a 2x6 print is wide", () => {
    const g = geometryFor(layoutOrThrow("strip-4"), 1200);
    expect(g.height / g.width).toBeGreaterThan(2.5);
    expect(g.height / g.width).toBeLessThan(3.4);
  });

  it("refuses a layout it does not know", () => {
    // @ts-expect-error deliberately wrong, to prove it fails loudly
    expect(() => layoutOrThrow("not-a-layout")).toThrow();
  });
});
