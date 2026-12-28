import { cabinet } from "./fitout3d";
import { fabricColor, sofaParts, woodColor, type Dims, type Part } from "./furniture3d";
import type { Shape3D } from "./types";

/**
 * Furniture built from its measurements alone: pick what kind of thing it is, give its width, depth and height, and
 * the parts fill exactly that box. The overall size is true; the details (legs, cushions, doors) are typical of the kind.
 * Back along -y, front facing +y, like every piece. No DOM or three.js here: the Worker imports this file.
 */

export type ShapeKind =
  | "sofa" | "lsofa" | "armchair" | "chair" | "officechair" | "stool" | "bed" | "bedside" | "table" | "roundtable" | "coffee" | "desk"
  | "tvconsole" | "sideboard" | "drawers" | "wardrobe" | "shelf" | "fridge" | "mirror" | "rug" | "lamp" | "box";

type Info = {
  label: string; /** A usual size (mm), shown as a hint only. */ usual: Dims;
  /** The Buy list type it belongs to. */ type: string; /** Rooms it usually goes in, best first. */ rooms: string[];
  /** Whether it's mostly cloth or wood, for its first colour. */ finish: "cloth" | "wood" | "steel";
};
const L = "r_living_dining", M = "r_master_bedroom", B2 = "r_bedroom_2", B3 = "r_bedroom_3", K = "r_kitchen";
export const SHAPES: Record<ShapeKind, Info> = {
  sofa: { label: "Sofa", usual: { w: 2200, d: 950, h: 850 }, type: "Furniture", rooms: [L], finish: "cloth" },
  lsofa: { label: "L-shaped sofa", usual: { w: 2700, d: 1650, h: 850 }, type: "Furniture", rooms: [L], finish: "cloth" },
  armchair: { label: "Armchair", usual: { w: 800, d: 850, h: 850 }, type: "Furniture", rooms: [L, M], finish: "cloth" },
  chair: { label: "Chair", usual: { w: 450, d: 520, h: 800 }, type: "Furniture", rooms: [L], finish: "cloth" },
  officechair: { label: "Office chair", usual: { w: 650, d: 650, h: 1100 }, type: "Furniture", rooms: [B3], finish: "cloth" },
  stool: { label: "Stool", usual: { w: 400, d: 400, h: 650 }, type: "Furniture", rooms: [K, L], finish: "wood" },
  bed: { label: "Bed", usual: { w: 1900, d: 2100, h: 1100 }, type: "Furniture", rooms: [M, B2, B3], finish: "cloth" },
  bedside: { label: "Bedside table", usual: { w: 450, d: 400, h: 500 }, type: "Furniture", rooms: [M, B2], finish: "wood" },
  table: { label: "Table", usual: { w: 1800, d: 900, h: 750 }, type: "Furniture", rooms: [L], finish: "wood" },
  roundtable: { label: "Round table", usual: { w: 1200, d: 1200, h: 750 }, type: "Furniture", rooms: [L], finish: "wood" },
  coffee: { label: "Coffee or side table", usual: { w: 1000, d: 600, h: 400 }, type: "Furniture", rooms: [L], finish: "wood" },
  desk: { label: "Desk", usual: { w: 1400, d: 700, h: 750 }, type: "Furniture", rooms: [B3, B2, M], finish: "wood" },
  tvconsole: { label: "TV console", usual: { w: 1800, d: 400, h: 500 }, type: "Furniture", rooms: [L, M], finish: "wood" },
  sideboard: { label: "Sideboard or cabinet", usual: { w: 1500, d: 450, h: 800 }, type: "Furniture", rooms: [L, B2], finish: "wood" },
  drawers: { label: "Chest of drawers", usual: { w: 800, d: 480, h: 1000 }, type: "Furniture", rooms: [M, B2, B3], finish: "wood" },
  wardrobe: { label: "Wardrobe or tall cabinet", usual: { w: 1500, d: 600, h: 2200 }, type: "Furniture", rooms: [B2, M, B3], finish: "wood" },
  shelf: { label: "Open shelf or bookcase", usual: { w: 800, d: 300, h: 1800 }, type: "Furniture", rooms: [B3, L, B2], finish: "wood" },
  fridge: { label: "Fridge", usual: { w: 900, d: 720, h: 1800 }, type: "Appliance", rooms: [K], finish: "steel" },
  mirror: { label: "Standing mirror", usual: { w: 600, d: 40, h: 1700 }, type: "Decor", rooms: [M, B2], finish: "wood" },
  rug: { label: "Rug", usual: { w: 2400, d: 1700, h: 10 }, type: "Soft furnishing", rooms: [L, M], finish: "cloth" },
  lamp: { label: "Floor lamp", usual: { w: 400, d: 400, h: 1600 }, type: "Lighting", rooms: [L, M], finish: "cloth" },
  box: { label: "Something else (plain box)", usual: { w: 600, d: 600, h: 850 }, type: "Furniture", rooms: [L], finish: "wood" },
};
export const SHAPE_KINDS = Object.keys(SHAPES) as ShapeKind[];
export const asKind = (k: string | undefined): ShapeKind => (k && k in SHAPES ? (k as ShapeKind) : "box");

/** First match wins, so the particular comes before the general. */
const WORDS: [RegExp, ShapeKind][] = [
  [/\b(rug|carpet)s?\b/i, "rug"], [/mattress|\bsheets?\b|bedding|duvet|pillow|cushion|\bcover\b|curtain|blind|bedside lamp|table lamp|desk lamp|pendant|ceiling/i, "box"],
  [/mirror/i, "mirror"], [/floor lamp|standing lamp|\blamp\b/i, "lamp"], [/fridge|refrigerator/i, "fridge"],
  [/bedside|night\s?stand|night\s?table/i, "bedside"], [/l-?\s?shaped?\s+(sofa|couch)|sectional|chaise|corner sofa|(sofa|couch).*l-?shape/i, "lsofa"],
  [/armchair|lounge chair|recliner chair|accent chair|easy chair/i, "armchair"], [/sofa|couch|settee|loveseat/i, "sofa"],
  [/(office|desk|gaming|ergonomic|task|swivel)\s*chair/i, "officechair"], [/stool|pouffe?|ottoman/i, "stool"], [/chair/i, "chair"], [/bench/i, "box"],
  [/wardrobe|armoire|closet/i, "wardrobe"], [/tv\s*(console|cabinet|bench|unit|stand)|media (console|unit)/i, "tvconsole"],
  [/\b(coffee|side|end|nesting|console) tables?\b/i, "coffee"], [/desk|\b(dressing|vanity) table/i, "desk"], [/\bround.*\btable|\btable.*\bround/i, "roundtable"], [/\btables?\b/i, "table"],
  [/chest of drawers|drawer|dresser/i, "drawers"], [/sideboard|buffet|credenza|cabinet|cupboard/i, "sideboard"], [/shel(f|ves|ving)|bookcase/i, "shelf"], [/\bbed\b|bed\s?frame/i, "bed"],
];
export const guessKind = (name: string): ShapeKind => WORDS.find(([re]) => re.test(name))?.[1] ?? "box";

/** A model's first colours, from what the item says about itself. */
export function shapeLook(kind: ShapeKind, text: string): Shape3D {
  const f = SHAPES[kind].finish, wood = woodColor(/oak|walnut|ash|wood|teak/i.test(text) ? text : "light wood");
  const said = /white|cream|black|gr[ea]y|beige|green|blue/i.test(text);
  const color = f === "steel" ? (/black/i.test(text) ? "#2f2d2b" : /white/i.test(text) ? "#efede8" : "#b9bcc0") : f === "wood" && (/oak|walnut|teak|ash\b/i.test(text) || !said) ? wood : fabricColor(text);
  return { kind, color, wood, side: /left/i.test(text) ? "left" : "right" };
}

const DARK = "#2f2d2b", WHITE = "#f4f1ea";
type More = Partial<Part>;
const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string, more: More = {}): Part => ({ x0, x1, y0, y1, z0, z1, color, ...more });
/** A colour made darker (k < 1). */
const dim = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("")}`;

/** The parts of a piece of this kind, filling w × d × h exactly. `text` (its name and specs) sets small things like a sofa's seats. */
export function shapeParts(look: Shape3D, { w, d, h }: Dims, text = ""): Part[] {
  const kind = asKind(look.kind), { color, wood } = look, X = w / 2, Y = d / 2;
  const at = (n: number, max: number) => Math.min(n, max);
  /** Four legs of side t, set in from the edges, up to z. */
  const legs = (t: number, inset: number, z: number, c = wood, more: More = {}) => [-1, 1].flatMap((sx) => [-1, 1].map((sy) => {
    const x = sx * (X - inset - t / 2), y = sy * (Y - inset - t / 2);
    return b(x - t / 2, x + t / 2, y - t / 2, y + t / 2, 0, z, c, { rough: 0.6, ...more });
  }));
  /** Closed cabinets with fronts that open, on short legs when low. */
  const box = (cols: number, rows: number, drawers = false, onLegs = h < 1000) => {
    const z = onLegs ? at(130, h * 0.2) : 0;
    return [...(onLegs ? legs(at(40, w * 0.1), at(30, d * 0.08), z, dim(wood, 0.7)) : []), ...cabinet(-X, X, -Y, Y, z, h, "down", Math.max(1, cols), { rows: Math.max(1, rows), drawers, color, body: dim(color, 0.78) })];
  };

  switch (kind) {
    case "sofa": case "armchair":
      return sofaParts({ w, d, h }, kind === "armchair" ? `1 seat ${text.replace(/\d\s*-?\s*seat/gi, "")}` : text, look);
    case "lsofa": {
      // A straight sofa along the back, and the long seat running to the front on one side.
      const main = Math.max(d * 0.55, at(950, d * 0.7)), cw = Math.max(at(650, w * 0.45), at(1000, w * 0.36)), arm = at(200, w * 0.09);
      const parts = sofaParts({ w, d: main, h }, text, look).map((p) => ({ ...p, y0: p.y0 - (d - main) / 2, y1: p.y1 - (d - main) / 2 }));
      const top = at(460, h * 0.54), cushion = at(160, top * 0.35), joint = -Y + main - 60;
      // "Right" is as you face the sofa from the front (its +x side is on your right).
      const s = look.side === "right" ? 1 : -1, edge = s * X, inner = s * (X - Math.max(cw, arm + 300)), x0 = Math.min(edge, inner), x1 = Math.max(edge, inner), t = 50;
      parts.push(b(x0, x1, joint, Y, 120, top - cushion, color, { shape: "round", r: 30, rough: 0.95 }), b(x0, x1, joint, Y, top - cushion, top, color, { shape: "round", r: 45, rough: 0.95 }));
      for (const x of [x0 + 60, x1 - 60]) parts.push(b(x - t / 2, x + t / 2, Y - 60 - t, Y - 60, 0, 120, DARK, { rough: 0.6 }));
      return parts;
    }
    case "chair": {
      const seat = at(460, h * 0.58), t = at(36, w * 0.1);
      return [...legs(t, 0, seat - 40), b(-X, X, -Y, Y, seat - 40, seat, color, { shape: "round", r: 15, rough: 0.9 }),
        ...[-1, 1].map((s) => { const x = s * (X - t / 2); return b(x - t / 2, x + t / 2, -Y, -Y + t, seat, h, wood, { rough: 0.6 }); }),
        b(-X + t, X - t, -Y, -Y + t, seat + (h - seat) * 0.45, h - 10, color, { rough: 0.9 })];
    }
    case "officechair": {
      const seat = at(480, h * 0.5), n = 5, r = 25;
      const base = Array.from({ length: n }, (_, i): Part => {
        const a = (i * 2 * Math.PI) / n + Math.PI / 2, x = Math.cos(a) * (X * 0.86), y = Math.sin(a) * (Y * 0.86);
        return { ...b(Math.min(0, x), Math.max(0, x), Math.min(0, y), Math.max(0, y), 40, 90, DARK), shape: "tube", r: 18, path: [[0, 0, 90], [x / 2, y / 2, 75], [x, y, 55]] };
      });
      const wheels = base.map((p) => { const [x, y] = p.path![2]; return b(x - r, x + r, y - r, y + r, 0, 2 * r, DARK, { shape: "cylX" }); });
      return [...base, ...wheels, b(-30, 30, -30, 30, 80, seat - 80, "#8d9094", { shape: "cylZ", metal: 0.6, rough: 0.35 }),
        b(-X, X, -Y + 60, Y, seat - 80, seat, color, { shape: "round", r: 35, rough: 0.95 }), b(-X + w * 0.08, X - w * 0.08, -Y, -Y + 70, seat + 60, h, color, { shape: "round", r: 30, rough: 0.95 }),
        b(-40, 40, -Y + 5, -Y + 65, seat - 60, seat + 100, DARK)];
    }
    case "stool":
      return [...legs(at(32, w * 0.1), w * 0.12, h - 50), b(-X, X, -Y, Y, h - 50, h, color, { shape: "cylZ", rough: 0.7 }), ...(h > 550 ? [b(-X * 0.62, X * 0.62, -Y * 0.62, -Y * 0.62 + 18, 200, 218, wood), b(-X * 0.62, X * 0.62, Y * 0.62 - 18, Y * 0.62, 200, 218, wood)] : [])];
    case "bed": {
      const head = at(90, d * 0.05), frame = at(300, h * 0.5), top = h > 700 ? at(560, h * 0.6) : h, pw = at(700, (w - 160) / 2), in_ = 40;
      const out = [b(-X, X, -Y, -Y + head, 0, h, color, { shape: "round", r: 25, rough: 0.95 }), b(-X, X, -Y + head, Y, 60, frame, color, { shape: "round", r: 20, rough: 0.95 }),
        ...legs(60, 40, 60, DARK), b(-X + in_, X - in_, -Y + head, Y - 30, frame, top, WHITE, { shape: "round", r: 50, rough: 0.95 })];
      if (h > 700) {
        out.push(b(-X + in_ - 5, X - in_ + 5, -Y + head + d * 0.32, Y - 20, frame + 60, top + 25, dim(color, 1.06), { shape: "round", r: 40, rough: 1 }));
        for (const x of w > 1250 ? [-w / 4, w / 4] : [0]) out.push(b(x - pw / 2, x + pw / 2, -Y + head + 30, -Y + head + 430, top - 20, at(h - 20, top + 110), "#ffffff", { shape: "round", r: 60, rough: 1 }));
      }
      return out;
    }
    case "bedside": return box(1, Math.round((h - 100) / 200), true);
    case "drawers": return box(w > 900 ? 2 : 1, Math.round(h / 230), true);
    case "tvconsole": return box(Math.round(w / 500), 1, true, h > 250);
    case "sideboard": return box(Math.round(w / 480), 1);
    case "wardrobe": return box(Math.round(w / 480), 1, false, false);
    case "fridge": return cabinet(-X, X, -Y, Y, 0, h, "down", w > 780 ? 2 : 1, { rows: 2, color, body: dim(color, 0.8) });
    case "table": case "desk": {
      const top = at(30, h * 0.08), t = at(60, w * 0.08);
      const out = [b(-X, X, -Y, Y, h - top, h, color, { rough: 0.5 }), ...legs(t, at(30, d * 0.05), h - top)];
      out.push(b(-X + t + 30, X - t - 30, -Y + 45, -Y + 65, h - top - 80, h - top, wood, { rough: 0.6 }));
      if (kind === "table") out.push(b(-X + t + 30, X - t - 30, Y - 65, Y - 45, h - top - 80, h - top, wood, { rough: 0.6 }));
      return out;
    }
    case "roundtable": {
      const top = at(30, h * 0.08), f = 0.55;
      return [b(-X, X, -Y, Y, h - top, h, color, { shape: "cylZ", rough: 0.5 }), b(-X * f, X * f, -Y * f, Y * f, 0, 25, wood, { shape: "cylZ", rough: 0.6 }), b(-w * 0.07, w * 0.07, -d * 0.07, d * 0.07, 25, h - top, wood, { shape: "cylZ", rough: 0.6 })];
    }
    case "coffee": {
      const round = /round|circular|oval/i.test(text), top = at(30, h * 0.1), t = at(40, w * 0.1);
      return round ? [b(-X, X, -Y, Y, h - top, h, color, { shape: "cylZ", rough: 0.5 }), ...legs(t, w * 0.17, h - top)]
        : [b(-X, X, -Y, Y, h - top, h, color, { rough: 0.5 }), ...legs(t, 0, h - top), b(-X + t, X - t, -Y + t, Y - t, h * 0.3, h * 0.3 + 18, wood, { rough: 0.6 })];
    }
    case "shelf": {
      const t = 20, n = Math.max(1, Math.round(h / 360)), bays = Math.max(1, Math.round(w / 800));
      return [b(-X, X, -Y, -Y + 8, 0, h, dim(color, 0.8)), ...Array.from({ length: bays + 1 }, (_, i) => { const x = -X + ((w - t) * i) / bays; return b(x, x + t, -Y + 8, Y, 0, h, color, { rough: 0.6 }); }),
        ...Array.from({ length: n + 1 }, (_, i) => { const z = ((h - t) * i) / n; return b(-X + t, X - t, -Y + 8, Y - 4, z, z + t, color, { rough: 0.6 }); })];
    }
    case "mirror":
      return [b(-X, X, -Y, Y - Math.min(6, d * 0.2), 0, h, wood, { rough: 0.6 }), b(-X + 25, X - 25, Y - Math.min(6, d * 0.2), Y, 25, h - 25, "#dfe9ee", { mirror: 1, rough: 0.05, metal: 0.7, glow: 0.25 })];
    case "rug": return [b(-X, X, -Y, Y, 0, h, color, { rough: 1 })];
    case "lamp": {
      const shade = at(320, h * 0.22);
      return [b(-X * 0.7, X * 0.7, -Y * 0.7, Y * 0.7, 0, 25, DARK, { shape: "cylZ" }), b(-12, 12, -12, 12, 25, h - shade * 0.5, DARK, { shape: "cylZ", metal: 0.4 }), b(-X, X, -Y, Y, h - shade, h, color, { shape: "cylZ", taper: 0.78, glow: 0.35 })];
    }
    default: return [b(-X, X, -Y, Y, 0, h, color)];
  }
}
