import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRAMES, SETS } from "@/frames/frames";

/** Width, height and whether there is see-through in it, read from a WebP's header. */
function webp(path: string) {
  const b = readFileSync(path);
  if (b.toString("ascii", 12, 16) !== "VP8X") return { w: 0, h: 0, alpha: false };
  return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), alpha: (b[20]! & 0x10) !== 0 };
}

describe("frames", () => {
  it("have ids and names of their own, and a set that exists", () => {
    expect(new Set(FRAMES.map((f) => f.id)).size).toBe(FRAMES.length);
    expect(new Set(FRAMES.map((f) => f.name)).size).toBe(FRAMES.length);
    for (const s of SETS) expect(FRAMES.some((f) => f.set === s.id), s.name).toBe(true);
  });

  it.each(FRAMES.map((f) => [f.id, f] as const))("%s has every picture the site asks for", (id, f) => {
    for (const kind of f.plain ? ["-p", "-t"] : ["", "-s", "-p", "-t"]) {
      expect(existsSync(`public/frames/${id}${kind}.webp`), `${id}${kind}`).toBe(true);
    }
    if (f.plain) return;
    const cut = webp(`public/frames/${id}.webp`);
    expect(cut, "full size, with windows you can see through").toEqual({ w: 1080, h: 1920, alpha: true });
    expect(statSync(`public/frames/${id}.webp`).size).toBeLessThan(450_000);
  });

  it.each(FRAMES.map((f) => [f.id, f] as const))("%s has windows big enough for a face, on the sheet", (_id, f) => {
    expect(f.slots.length).toBeGreaterThan(0);
    for (const s of f.slots) {
      expect(s.w * f.size[0], "width in pixels").toBeGreaterThan(200);
      expect(s.h * f.size[1], "height in pixels").toBeGreaterThan(200);
      expect(s.x).toBeGreaterThan(0.05);
      expect(s.x).toBeLessThan(0.95);
      expect(s.y).toBeGreaterThan(0.05);
      expect(s.y).toBeLessThan(0.95);
      expect(Math.abs(s.r)).toBeLessThan(15);
    }
  });

  // Left to right, top to bottom: linked, the even windows are yours and the odd ones theirs.
  it("puts each pair of windows side by side or one above the other, first one first", () => {
    for (const f of FRAMES.filter((x) => x.slots.length % 2 === 0)) {
      for (let i = 0; i < f.slots.length; i += 2) {
        const [a, b] = [f.slots[i]!, f.slots[i + 1]!];
        expect(a.x < b.x || a.y < b.y, `${f.id} ${i}`).toBe(true);
      }
    }
  });

  it("leaves nothing in the folder that no frame uses", () => {
    const wanted = new Set(FRAMES.flatMap((f) => ["", "-s", "-p", "-t"].map((k) => `${f.id}${k}.webp`)));
    expect(readdirSync("public/frames").filter((n) => !wanted.has(n))).toEqual([]);
  });
});
