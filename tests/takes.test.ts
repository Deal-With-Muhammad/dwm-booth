import { describe, expect, it } from "vitest";
import { FRAMES, frameOrDefault } from "@/frames/frames";
import { cellFor, ownWindows, slotsOfTake, takeOfSlot, takesNeeded, type Photo, type Take } from "@/booth/takes";
import { applyLook, lookCss, lookOrDefault, LOOKS } from "@/booth/looks";

const pic = (url: string) => ({ url, width: 1, height: 1, source: null as unknown as CanvasImageSource }) satisfies Photo;
const both = (n: number): Take[] => Array.from({ length: n }, (_, i) => ({ host: pic(`h${i}`), guest: pic(`g${i}`) }));

describe("which photo goes where", () => {
  it.each([false, true])("fills every window of every frame (linked: %s)", (linked) => {
    for (const f of FRAMES) {
      const takes = both(takesNeeded(f.slots.length, linked));
      const landed = takes.flatMap((_, t) => slotsOfTake(f.slots.length, linked, t)).sort((a, b) => a - b);
      expect(landed, f.id).toEqual(f.slots.map((_, i) => i));
      f.slots.forEach((_, i) => {
        const c = cellFor(f, i, takes, linked);
        expect(c.kind === "one" ? c.photo : c.left && c.right, `${f.id} window ${i}`).toBeTruthy();
      });
    }
  });

  it("gives two people a window each when the windows can be shared out", () => {
    const f = frameOrDefault("neighbours");
    expect(ownWindows(f.slots.length, true)).toBe(true);
    const urls = f.slots.map((_, i) => (cellFor(f, i, both(2), true) as { photo: Photo }).photo.url);
    expect(urls).toEqual(["h0", "g0", "h1", "g1"]);
    expect(takeOfSlot(4, true, 3)).toBe(1);
  });

  it("puts them side by side in one window when they can't be", () => {
    expect(cellFor(frameOrDefault("dog"), 0, both(1), true)).toMatchObject({ kind: "two", left: { url: "h0" }, right: { url: "g0" } });
  });

  it("goes round again in a frame with more windows than there are photos", () => {
    const f = frameOrDefault("cat");
    const solo: Take[] = [{ host: pic("a"), guest: null }, { host: pic("b"), guest: null }];
    const urls = f.slots.map((_, i) => (cellFor(f, i, solo, false, true) as { photo: Photo | null }).photo?.url);
    expect(urls).toEqual(["a", "b", "a", "b"]);
    expect(cellFor(f, 3, solo, false)).toEqual({ kind: "one", photo: null });
  });

  it("falls back to a real frame for an address it doesn't know", () => {
    expect(frameOrDefault("midnight")).toBe(FRAMES[0]);
    expect(frameOrDefault(null)).toBe(FRAMES[0]);
  });
});

describe("looks", () => {
  const run = (id: string, rgba: number[]) => {
    const d = new Uint8ClampedArray(rgba);
    applyLook(d, lookOrDefault(id));
    return [...d];
  };
  it("natural changes nothing, on screen or in the file", () => {
    expect(run("natural", [12, 200, 99, 255])).toEqual([12, 200, 99, 255]);
    expect(lookCss(lookOrDefault("natural"))).toBe("none");
  });
  it("black and white has no colour left in it, and leaves alpha alone", () => {
    const [r, g, b, a] = run("bw", [200, 40, 90, 128]);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(a).toBe(128);
  });
  it("keep white from turning grey-dark and black from turning white", () => {
    for (const l of LOOKS) {
      expect(run(l.id, [255, 255, 255, 255])[1], l.id).toBeGreaterThan(200);
      expect(run(l.id, [0, 0, 0, 255])[1], l.id).toBeLessThan(40);
    }
  });
});
