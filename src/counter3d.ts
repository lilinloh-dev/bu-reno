import { COFFEE_MACHINES, coffeeParts } from "./coffee3d";
import { DISPENSERS, dispenserParts } from "./dispenser3d";
import type { Part, Piece } from "./furniture3d";
import type { Home } from "./types";

/**
 * The machines on the dry pantry's counter: a coffee machine and a water dispenser, each picked from a few real ones
 * in the 3D view and moved along the counter.
 */
export type Machine = {
  id: string; brand: string; name: string; colour: string; hex: string; w: number; d: number; h: number; about: string; price: string;
  page: string; /** Whose page that is. */ shop: string; /** What it needs on the counter, for its card. */ needs: string;
};
export type CounterKind = { id: "coffee" | "dispenser"; key: string; label: string; icon: string; list: Machine[]; parts: (m: Machine) => Part[] };
/** The ids are the Home fields that hold the one chosen. */
export const COUNTER_KINDS: CounterKind[] = [
  { id: "coffee", key: "m:r_living_dining:coffee-machine", label: "Coffee machine", icon: "☕", list: COFFEE_MACHINES, parts: coffeeParts },
  { id: "dispenser", key: "m:r_living_dining:water-dispenser", label: "Water dispenser", icon: "💧", list: DISPENSERS, parts: dispenserParts },
];
/** When the prices in the lists were on the shops' pages. */
export const PRICED = "2 Jan 2027";
/** The kind a piece is, if it's one of these (and nothing else stands in its place). */
export const counterKind = (p: Pick<Piece, "key" | "lib">) => (p.lib ? undefined : COUNTER_KINDS.find((k) => k.key === p.key));
/** The one chosen, or the first in the list until one is. */
export const chosen = (k: CounterKind, home?: Home) => k.list.find((m) => m.id === home?.[k.id]) ?? k.list[0];

/** The dry pantry's counter: its front edge, the stone upstand at the back, its two ends and its top (plan mm). */
export const COUNTER = { x0: 7980, x1: 8588, y0: 5185, y1: 7050, top: 900 };
/** Keeps something this big on the counter (snapped to 10 mm). */
export function onCounter(x: number, y: number, size: { w: number; d: number }) {
  const fit = (v: number, lo: number, hi: number) => Math.min(Math.floor(hi / 10) * 10, Math.max(Math.ceil(lo / 10) * 10, Math.round(v / 10) * 10));
  return { x: fit(x, COUNTER.x0 + size.w / 2, COUNTER.x1 - size.w / 2), y: fit(y, COUNTER.y0 + size.d / 2, COUNTER.y1 - size.d / 2) };
}

/** What the plan's machine is, for the one chosen. */
export const machinePiece = (k: CounterKind, m: Machine): Pick<Piece, "label" | "w" | "d" | "h" | "parts" | "shop" | "note" | "approx"> => ({
  label: `${k.label}: ${m.name}`, w: m.w, d: m.d, h: COUNTER.top + m.h, parts: k.parts(m), shop: m.page, approx: false, note: `${m.brand}, ${m.colour}. ${m.about}. ${m.needs}`,
});
