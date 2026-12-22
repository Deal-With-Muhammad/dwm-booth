import cut from "./slots.json";

/**
 * The frames: places and things a photograph can be inside.
 *
 * A scene is a real-looking photograph with its windows cut out
 * (public/frames/<id>.webp, made by tools/build_frames.py). Your photos go
 * behind it, so a paw, a sock or a goldfish in front of a window stays in
 * front of you. A plain strip is drawn in the browser instead.
 */

/** One window: its centre, width and height as fractions of the sheet, and its tilt in degrees. */
export interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export type SetId = "places" | "playful" | "keepsakes" | "plain";

export const SETS: { id: SetId; name: string }[] = [
  { id: "places", name: "Places" },
  { id: "playful", name: "Playful" },
  { id: "keepsakes", name: "Keepsakes" },
  { id: "plain", name: "Plain strips" },
];

export interface Frame {
  id: string;
  name: string;
  set: SetId;
  /** Part of the one-off unlock. It can be tried by anyone; saving marks it until then. */
  premium: boolean;
  /** Pixels of the finished picture. */
  size: [number, number];
  slots: Slot[];
  /** Drawn in the browser on coloured paper rather than cut from a photograph. */
  plain: boolean;
}

const cuts = cut as Record<string, Slot[]>;

function scene(id: string, name: string, set: SetId, premium = false): Frame {
  const slots = cuts[id];
  if (!slots?.length) throw new Error(`No windows for frame "${id}". Run tools/build_frames.py.`);
  return { id, name, set, premium, size: [1080, 1920], slots, plain: false };
}

/** Margin and gutter as fractions of the sheet's width: the ratio real booths print. */
const MARGIN = 0.062;
const GUTTER = 0.0221;

function strip(id: string, name: string, cols: number, rows: number, cellAspect: number, footer: number, width: number): Frame {
  const cw = (1 - MARGIN * 2 - GUTTER * (cols - 1)) / cols;
  const ch = cw / cellAspect;
  const tall = MARGIN * 2 + ch * rows + GUTTER * (rows - 1) + footer;
  const slots: Slot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: MARGIN + cw / 2 + c * (cw + GUTTER),
        y: (MARGIN + ch / 2 + r * (ch + GUTTER)) / tall,
        w: cw,
        h: ch / tall,
        r: 0,
      });
    }
  }
  return { id, name, set: "plain", premium: false, size: [width, Math.round(width * tall)], slots, plain: true };
}

/** In the order the wall shows them: neighbours on the wall should not look alike. */
export const FRAMES: Frame[] = [
  scene("laundromat", "Laundromat", "places"),
  scene("cat", "Cat in the way", "playful"),
  scene("vending", "Vending machine", "places"),
  scene("street", "Held up", "keepsakes"),
  scene("goldfish", "Goldfish bowls", "playful"),
  scene("camper", "Camper van", "places", true),
  scene("dog", "Good dog", "playful"),
  scene("picnic", "Picnic", "keepsakes"),
  scene("subway", "Subway poster", "places"),
  scene("scrapbook", "Scrapbook", "keepsakes", true),
  scene("neighbours", "Neighbours", "places"),
  scene("claw", "Claw machine", "playful"),
  scene("jeans", "Back pocket", "keepsakes"),
  scene("cinema", "Cinema", "places", true),
  scene("bento", "Bento box", "playful"),
  scene("locket", "Locket", "keepsakes", true),
  scene("bus", "Double-decker", "places"),
  scene("tvs", "Old TVs", "playful"),
  scene("phone-case", "Phone case", "keepsakes"),
  scene("porthole", "Porthole", "places"),
  scene("chocolates", "Chocolate box", "playful", true),
  scene("fridge", "Fridge door", "keepsakes"),
  scene("courtyard", "Courtyard", "places"),
  scene("cake", "Lunchbox cake", "playful"),
  scene("film", "Film strips", "keepsakes", true),
  scene("car", "Rainy night drive", "places"),
  scene("capsules", "Capsule toys", "playful", true),
  scene("parcel", "Parcel", "keepsakes"),
  scene("museum", "Museum", "places", true),
  scene("snow-globe", "Snow globe", "playful"),
  scene("vinyl", "Record sleeve", "keepsakes"),
  scene("string", "On the line", "keepsakes"),
  scene("locker", "School locker", "keepsakes"),
  strip("strip", "Strip of four", 1, 4, 1.3333, 0.1817, 900),
  strip("strip-3", "Strip of three", 1, 3, 1.3333, 0.1365, 900),
  strip("four", "Four square", 2, 2, 0.8, 0.12, 1200),
  strip("six", "Six up", 2, 3, 1.032, 0.09, 1200),
];

export const FRAME_BY_ID = new Map(FRAMES.map((f) => [f.id, f]));

export function frameOrDefault(id: string | null | undefined): Frame {
  return (id && FRAME_BY_ID.get(id)) || FRAMES[0]!;
}

export function overlaySrc(f: Frame, small = false): string {
  return `/frames/${f.id}${small ? "-s" : ""}.webp`;
}

/** The frame with somebody already in it, for choosing by. */
export function previewSrc(f: Frame): string {
  return `/frames/${f.id}-p.webp`;
}
