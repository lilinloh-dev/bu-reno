import { FLAT, openingsFor, ROOMS3D, roomSize, type Pt } from "./model3d";
import type { Part, Piece } from "./furniture3d";

/**
 * The plan as a DXF (AutoCAD R12, which every CAD program opens): millimetres, 1:1, one layer for each item so it can
 * be switched on and off there too. Items hidden in the 3D view come in with their layer off.
 */

const COLORS: Record<string, number> = { Carpentry: 32, Kitchen: 30, Appliances: 5, Furniture: 150, "Curtains & rugs": 9, Bathroom: 4, Pipes: 1, Landscaping: 83, "Aircon & fans": 140, "Ceiling & lights": 2, "Doors & screens": 3, "Smart home": 6, "ROM day": 220 };
// R12 layer names: capitals, digits, - and _, at most 31.
const plain = (s: string) => s.normalize("NFKD").replace(/×/g, "x").replace(/≈/g, "~").replace(/·/g, "-").replace(/[^\x20-\x7e]/g, "");

export function planDxf(pieces: Piece[], hidden: Set<string>, yardOpen: boolean, names: (id: string) => string): string {
  const layers = new Map<string, { color: number; off: boolean }>(), ents: string[] = [];
  const layer = (name: string, color: number, off = false) => {
    const base = plain(name).toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 28);
    let id = base;
    for (let n = 2; layers.has(id); n++) id = `${base.slice(0, 28)}_${n}`;
    layers.set(id, { color, off });
    return id;
  };
  const g = (...pairs: (string | number)[]) => { let s = ""; for (let i = 0; i < pairs.length; i += 2) s += `${pairs[i]}\n${pairs[i + 1]}\n`; return s; };
  const n = (v: number) => (Math.round(v * 10) / 10).toString();
  // The plan's y runs down; CAD's runs up.
  const poly = (on: string, pts: Pt[]) => {
    ents.push(g(0, "POLYLINE", 8, on, 66, 1, 70, 1, 10, 0, 20, 0, 30, 0) + pts.map(([x, y]) => g(0, "VERTEX", 8, on, 10, n(x), 20, n(-y), 30, 0)).join("") + g(0, "SEQEND", 8, on));
  };
  const line = (on: string, a: Pt, b: Pt) => ents.push(g(0, "LINE", 8, on, 10, n(a[0]), 20, n(-a[1]), 30, 0, 11, n(b[0]), 21, n(-b[1]), 31, 0));
  const text = (on: string, [x, y]: Pt, h: number, s: string, turn = 0) => ents.push(g(0, "TEXT", 8, on, 10, n(x), 20, n(-y), 30, 0, 40, h, 1, plain(s), 50, turn, 72, 1, 11, n(x), 21, n(-y), 31, 0));
  const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  const walls = layer("A-WALL", 7);
  poly(walls, FLAT.outer);
  FLAT.holes.forEach((h) => poly(walls, h));
  const on = { door: layer("A-DOOR-OPENING", 3), window: layer("A-WINDOW", 4), gap: layer("A-WALL-REMOVED", 1) };
  for (const o of openingsFor(yardOpen)) {
    poly(on[o.kind], box(o.x0, o.y0, o.x1, o.y1));
    if (o.kind === "window") {
      const [mx, my] = [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2];
      if (o.x1 - o.x0 > o.y1 - o.y0) line(on.window, [o.x0, my], [o.x1, my]); else line(on.window, [mx, o.y0], [mx, o.y1]);
    }
  }
  const rooms = layer("A-ROOM-NAME", 7), dims = layer("A-DIMENSION", 8);
  for (const id of Object.keys(ROOMS3D)) {
    const s = roomSize(id);
    text(rooms, [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2], 130, names(id));
    text(rooms, [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 + 190], 100, `${s.w} x ${s.d} clear`);
  }
  // Running dimensions along the top and right, as HDB sets them out (wall centre-lines).
  const chain = (at: number[], across: boolean, off: number) => at.slice(1).forEach((b, i) => {
    const a = at[i], p = (v: number, k = 0): Pt => (across ? [v, off + k] : [off + k, v]);
    line(dims, p(a), p(b));
    for (const v of [a, b]) line(dims, p(v, -80), p(v, 80));
    text(dims, across ? [(a + b) / 2, off - 60] : [off - 60, (a + b) / 2], 130, `${b - a}`, across ? 0 : 90);
  });
  chain([0, 5755, 8600, 11565, 14815], true, -700);
  chain([0, 14815], true, -1150);
  chain([0, 9790], false, 15600);

  for (const p of pieces) {
    const id = layer(p.label, COLORS[p.cat] ?? 7, hidden.has(p.key)), a = (p.rot * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    const put = ([x, y]: Pt): Pt => [p.x + x * cos - y * sin, p.y + x * sin + y * cos];
    const seen = new Set<string>();
    const draw = (q: Part) => {
      if (q.x1 - q.x0 < 15 && q.y1 - q.y0 < 15) return;
      const key = [q.x0, q.y0, q.x1, q.y1].map((v) => Math.round(v / 5)).join() + (q.shape ?? "");
      if (seen.has(key)) return;
      seen.add(key);
      if (q.shape === "cylZ") {
        const [cx, cy, rx, ry] = [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.x1 - q.x0) / 2, (q.y1 - q.y0) / 2];
        poly(id, Array.from({ length: 24 }, (_, i): Pt => put([cx + rx * Math.cos((i * Math.PI) / 12), cy + ry * Math.sin((i * Math.PI) / 12)])));
      } else poly(id, (q.shape === "prismZ" ? q.outline! : box(q.x0, q.y0, q.x1, q.y1)).map(put));
    };
    // Models made of very many small parts (the fridge, the washer) are drawn as their outline.
    if ((p.product || p.rom) && p.parts.length > 60) poly(id, box(-p.w / 2, -p.d / 2, p.w / 2, p.d / 2).map(put));
    else p.parts.forEach(draw);
    if (!p.quiet) text(id, [p.x, p.y], 70, p.label);
  }

  const table = [...layers].map(([name, l]) => g(0, "LAYER", 2, name, 70, 0, 62, l.off ? -l.color : l.color, 6, "CONTINUOUS")).join("");
  return g(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 4, 9, "$EXTMIN", 10, -500, 20, -10500, 30, 0, 9, "$EXTMAX", 10, 16000, 20, 1500, 30, 0, 0, "ENDSEC")
    + g(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LTYPE", 70, 1, 0, "LTYPE", 2, "CONTINUOUS", 70, 0, 3, "Solid line", 72, 65, 73, 0, 40, 0, 0, "ENDTAB", 0, "TABLE", 2, "LAYER", 70, layers.size) + table + g(0, "ENDTAB", 0, "ENDSEC")
    + g(0, "SECTION", 2, "ENTITIES") + ents.join("") + g(0, "ENDSEC", 0, "EOF");
}
