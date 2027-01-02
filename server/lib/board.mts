import { timingSafeEqual } from "node:crypto";
import * as db from "./store.mts";
import { buildBoard, DEFAULT_BOARD, linkName, stamp, type Board, type BoardOptions, type BoardShare } from "../../src/board.ts";
import { buildFlat, sharedTours, type SharedFlat } from "../../src/sharedFlat.ts";
import type { Home, Idea, LayoutVersion, Product, Render, Room } from "../../src/types.ts";

type SharedBoard = Board & { flat: SharedFlat };

/** The mood board's share link for interior designers: one at a time, kept in meta under "board". */
const KEY = "board";

export const getShare = () => db.getMeta<BoardShare>(KEY);

/** Turns sharing on (or changes its settings); `renew` swaps in a new link so the old one stops working. */
export async function saveShare(patch: Partial<BoardOptions> & { renew?: boolean; name?: string }, by: string) {
  const now = await getShare();
  const pick = (k: keyof BoardOptions) => (typeof patch[k] === "boolean" ? patch[k]! : now ? !!now[k] : !!DEFAULT_BOARD[k]);
  const next: BoardShare = {
    token: now && !patch.renew ? now.token : Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url"),
    name: (typeof patch.name === "string" ? linkName(patch.name) : now?.name) || undefined,
    hidePrices: pick("hidePrices"), showDropped: pick("showDropped"), hideMap: pick("hideMap"), showBrief: pick("showBrief"),
    createdAt: now && !patch.renew ? now.createdAt : Date.now(), by: now && !patch.renew ? now.by : by,
  };
  await db.setMeta(KEY, next);
  return next;
}

export const stopShare = () => db.setMeta(KEY, null);

/** The share settings if `token` is the live link, else null. */
export async function shareFor(token: string) {
  const share = await getShare();
  if (!share || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const a = Buffer.from(token), b = Buffer.from(share.token);
  return a.length === b.length && timingSafeEqual(a, b) ? share : null;
}

const all = async <T,>(col: db.Collection) => (await db.getCollection(col)) as unknown as T[];

/** The board as the shared page sees it, with the flat in 3D and its layout versions: nothing else from the app goes out. */
export async function sharedBoard(share: BoardShare): Promise<SharedBoard> {
  const [home, rooms, ideas, products, layouts, renders] = await Promise.all([
    db.getHome() as Promise<Home>, all<Room>("rooms"), all<Idea>("ideas"), all<Product>("products"), all<LayoutVersion>("layouts"), all<Render>("renders"),
  ]);
  const board = buildBoard(home, rooms, ideas, share, products), flat = buildFlat(home, rooms, products, layouts, renders, share);
  return { ...board, flat, updatedAt: Math.max(board.updatedAt, ...[home, ...(share.showBrief ? products : []), ...layouts, ...sharedTours(renders)].map(stamp)) };
}

/** Whether the shared page shows this photo: one of an idea on the board, or of a 360° design. */
export async function sharesImage(share: BoardShare, id: string) {
  const [home, rooms, ideas, renders] = await Promise.all([db.getHome() as Promise<Home>, all<Room>("rooms"), all<Idea>("ideas"), all<Render>("renders")]);
  return buildBoard(home, rooms, ideas, share).ideas.some((i) => i.images.includes(id)) || sharedTours(renders).some((r) => r.faces!.includes(id));
}
