import { m } from "./plan";
import { api } from "./store";
import { furnitureOf, type Piece } from "./furniture3d";
import type { AppState, LayoutPiece, LayoutVersion } from "./types";

/** Saved versions of the flat's layout (the 3D view's pieces and where they stand), and what changed between two. */

export const layoutPieces = (placed: Piece[], off: Set<string>): LayoutPiece[] => placed.map((p) => ({
  k: p.key, label: p.label, cat: p.cat, room: p.room, x: Math.round(p.x), y: Math.round(p.y), rot: p.rot, w: Math.round(p.w), d: Math.round(p.d), h: Math.round(p.h), ...(p.lib ? { lib: p.lib.id } : {}), ...(off.has(p.key) ? { off: true } : {}),
}));

/** Oldest first: the first is version 1. */
export const inOrder = (versions: LayoutVersion[] | undefined) => [...(versions ?? [])].sort((a, b) => a.createdAt - b.createdAt);

export type Change = { kind: "added" | "removed" | "moved" | "hidden" | "shown"; label: string; text: string; from?: LayoutPiece; to?: LayoutPiece };

const way = (a: LayoutPiece, b: LayoutPiece) => {
  const dx = b.x - a.x, dy = b.y - a.y, out: string[] = [];
  if (Math.abs(dx) >= 10) out.push(`${m(Math.abs(dx))} m ${dx > 0 ? "right" : "left"}`);
  if (Math.abs(dy) >= 10) out.push(`${m(Math.abs(dy))} m ${dy > 0 ? "down" : "up"}`);
  return out.join(" and ");
};

/** What changed from one layout to the next, in words ("right" and "up" as on the plan). */
export function changesBetween(a: Pick<LayoutVersion, "pieces" | "yardOpen">, b: Pick<LayoutVersion, "pieces" | "yardOpen">, names: (id: string) => string): Change[] {
  const was = new Map(a.pieces.map((p) => [p.k, p])), is = new Set(b.pieces.map((p) => p.k)), out: Change[] = [];
  for (const to of b.pieces) {
    const from = was.get(to.k), { label } = to;
    if (!from) { out.push({ kind: "added", label, text: `Added in ${names(to.room)}`, to }); continue; }
    const said: string[] = from.lib !== to.lib ? [`replaced ${from.label}`] : [], moved = way(from, to), turn = (((to.rot - from.rot) % 360) + 360) % 360;
    if (from.room !== to.room) said.push(`moved from ${names(from.room)} to ${names(to.room)}`);
    else if (moved) said.push(`moved ${moved}`);
    if (turn) said.push(`turned ${turn > 180 ? 360 - turn : turn}° ${turn > 180 ? "anticlockwise" : "clockwise"}`);
    if (Math.max(Math.abs(from.w - to.w), Math.abs(from.d - to.d), Math.abs(from.h - to.h)) >= 10) said.push(`now ${m(to.w)} × ${m(to.d)} × ${m(to.h)} m (was ${m(from.w)} × ${m(from.d)} × ${m(from.h)})`);
    if (!!from.off !== !!to.off) said.push(to.off ? "hidden" : "shown again");
    if (!said.length) continue;
    const only = said.length === 1 && !!from.off !== !!to.off, text = said.join(", ") + (only ? ` in ${names(to.room)}` : "");
    out.push({ kind: only ? (to.off ? "hidden" : "shown") : "moved", label, text: text[0].toUpperCase() + text.slice(1), from, to });
  }
  for (const from of a.pieces) if (!is.has(from.k)) out.push({ kind: "removed", label: from.label, text: `Removed from ${names(from.room)}`, from });
  if (a.yardOpen !== b.yardOpen) out.push({ kind: b.yardOpen ? "removed" : "added", label: "Wall between kitchen and yard", text: b.yardOpen ? "Taken out" : "Put back" });
  return out;
}

const FIRST = "layout_v1";
let asked: Promise<LayoutVersion | null> | null = null;
/** Version 1 is the layout as it stood when versions came in: made once, before anyone changes it, from what's on the server now. */
export function firstVersion(): Promise<LayoutVersion | null> {
  return (asked ||= (async () => {
    const now = await api<AppState>("/api/state");
    if (now.layouts?.length) return null;
    const v: LayoutVersion = { id: FIRST, createdAt: Date.now(), by: now.user.name, note: "First version", yardOpen: true, pieces: layoutPieces(furnitureOf(now.home, now.products).placed, new Set()) };
    await api(`/api/c/layouts/${v.id}`, { method: "PUT", body: JSON.stringify(v) });
    return v;
  })().catch(() => { asked = null; return null; }));
}
