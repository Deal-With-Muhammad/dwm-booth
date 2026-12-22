/**
 * Looks: what a photograph can be made to feel like.
 *
 * Each is a list of steps. On screen the steps become a CSS filter; in the
 * saved picture the same sums are done on the pixels here, because Safari on
 * iPhones does not apply filters to a canvas and the saved photo would come
 * out without the look you chose.
 */

type Step = ["grayscale" | "sepia" | "saturate" | "contrast" | "brightness", number];

export interface Look {
  id: string;
  name: string;
  steps: Step[];
}

export const LOOKS: Look[] = [
  { id: "natural", name: "Natural", steps: [] },
  { id: "flash", name: "Flash", steps: [["brightness", 1.1], ["contrast", 1.16], ["saturate", 1.12]] },
  { id: "film", name: "Film", steps: [["sepia", 0.16], ["saturate", 1.15], ["contrast", 0.96], ["brightness", 1.05]] },
  { id: "faded", name: "Faded", steps: [["saturate", 0.72], ["contrast", 0.84], ["brightness", 1.1]] },
  { id: "bw", name: "Black and white", steps: [["grayscale", 1], ["contrast", 1.14]] },
  { id: "silver", name: "Silver", steps: [["grayscale", 1], ["contrast", 0.88], ["brightness", 1.12]] },
  { id: "sepia", name: "Sepia", steps: [["sepia", 0.7], ["contrast", 1.02]] },
  { id: "bold", name: "Bold", steps: [["saturate", 1.5], ["contrast", 1.08]] },
];

export function lookOrDefault(id: string | null | undefined): Look {
  return LOOKS.find((l) => l.id === id) ?? LOOKS[0]!;
}

export function lookCss(look: Look): string {
  return look.steps.length ? look.steps.map(([k, v]) => `${k}(${v})`).join(" ") : "none";
}

/** The matrices the CSS filter specification gives for each function. */
function matrix(kind: Step[0], v: number): number[] | null {
  if (kind === "grayscale") {
    const s = 1 - Math.min(1, v);
    return [
      0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s,
      0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s,
      0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s,
    ];
  }
  if (kind === "sepia") {
    const s = 1 - Math.min(1, v);
    return [
      0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
      0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
      0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s,
    ];
  }
  if (kind === "saturate") {
    return [
      0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v,
      0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v,
      0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v,
    ];
  }
  return null;
}

const clamp = (n: number) => (n < 0 ? 0 : n > 255 ? 255 : n);

/** Applies a look to RGBA pixels, in place. */
export function applyLook(data: Uint8ClampedArray, look: Look): void {
  for (const [kind, v] of look.steps) {
    const m = matrix(kind, v);
    if (m) {
      const [a, b, c, d, e, f, g, h, k] = m as [number, number, number, number, number, number, number, number, number];
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!, gr = data[i + 1]!, bl = data[i + 2]!;
        data[i] = clamp(a * r + b * gr + c * bl);
        data[i + 1] = clamp(d * r + e * gr + f * bl);
        data[i + 2] = clamp(g * r + h * gr + k * bl);
      }
    } else {
      const table = new Uint8ClampedArray(256);
      for (let n = 0; n < 256; n++) table[n] = kind === "contrast" ? (n - 127.5) * v + 127.5 : n * v;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = table[data[i]!]!;
        data[i + 1] = table[data[i + 1]!]!;
        data[i + 2] = table[data[i + 2]!]!;
      }
    }
  }
}
