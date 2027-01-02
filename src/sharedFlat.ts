/**
 * What the mood board's share link needs to show our flat as we see it: the 3D view, the layout versions and the
 * 360° designs. Built by the Worker, field by field, so nothing else about the home or the Buy list goes out.
 * No DOM or React here: the Worker imports this file.
 */
import { stripPrices, type BoardOptions } from "./board";
import { unitOf } from "./place";
import { furnitureOf, itemOf, lookWords } from "./furniture3d";
import type { Home, LayoutVersion, Product, Render, Room } from "./types";

/** `home.address` is only the unit number, for the view from its windows; left out when the map and address are hidden. */
export type SharedFlat = { home: Pick<Home, "northDeg" | "layout3d" | "worktop" | "floor" | "heater" | "coffee" | "dispenser" | "look3d" | "address">; rooms: Room[]; products: Product[]; layouts: LayoutVersion[]; renders: Render[] };

/** The finished 360° designs, which the virtual tour shows. */
export const sharedTours = (renders: Render[]) => renders.filter((r) => r.kind === "tour" && r.status === "done" && r.faces?.length === 6);

/** Where things stand for our ROM is between us. */
const withoutRom = (layout: Home["layout3d"]) => layout && Object.fromEntries(Object.entries(layout).filter(([k]) => !k.startsWith("rom:")));

export function buildFlat(home: Home, rooms: Room[], products: Product[], layouts: LayoutVersion[], renders: Render[], opts: BoardOptions): SharedFlat {
  const clean = opts.hidePrices ? stripPrices : (s?: string) => s;
  // Only the Buy list items that stand in the 3D view, or that a piece in it stands for.
  const used = new Set(furnitureOf(home, products).placed.map((p) => (p.lib && p.key.startsWith("p:") ? p.key.slice(2) : itemOf(p, products)?.id)));
  return {
    home: { northDeg: home.northDeg, layout3d: withoutRom(home.layout3d), worktop: home.worktop, floor: home.floor, heater: home.heater, coffee: home.coffee, dispenser: home.dispenser, look3d: home.look3d, address: opts.hideMap ? undefined : unitOf(home.address) },
    rooms: rooms.map((r) => ({ id: r.id, name: r.name, order: r.order })),
    products: products.filter((p) => used.has(p.id)).map((p): Product => ({
      id: p.id, name: clean(p.name) || p.name, kind: p.kind, status: p.status, brand: p.brand, model: p.model, supplier: p.supplier, link: p.link,
      specs: clean(p.specs), size: p.size, dims: p.dims, shape3d: p.shape3d, colour: p.colour, warranty: clean(p.warranty), qty: p.qty, createdAt: p.createdAt, images: [],
      notes: lookWords(p.notes), // our notes stay private; only the words that shape and colour the model go
      ...(opts.hidePrices ? {} : { price: p.price, priceLow: p.priceLow, priceHigh: p.priceHigh }),
    })),
    layouts: layouts.map((v) => ({
      id: v.id, createdAt: v.createdAt, by: v.by, note: clean(v.note), yardOpen: v.yardOpen,
      pieces: v.pieces.map((p) => ({ ...p, label: clean(p.label) || p.label })),
    })),
    renders: sharedTours(renders).map((r) => ({
      id: r.id, roomId: r.roomId, kind: r.kind, status: r.status, faces: r.faces, fov: r.fov, orient: r.orient, note: clean(r.note), by: r.by, createdAt: r.createdAt,
      ideaIds: [], prompt: "", aspect: r.aspect,
    })),
  };
}
