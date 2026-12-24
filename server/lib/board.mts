import { timingSafeEqual } from "node:crypto";
import * as db from "./store.mts";
import { buildBoard, DEFAULT_BOARD, type BoardOptions, type BoardShare } from "../../src/board.ts";
import type { Home, Idea, Room } from "../../src/types.ts";

/** The mood board's share link for interior designers: one at a time, kept in meta under "board". */
const KEY = "board";

export const getShare = () => db.getMeta<BoardShare>(KEY);

/** Turns sharing on (or changes its settings); `renew` swaps in a new link so the old one stops working. */
export async function saveShare(patch: Partial<BoardOptions> & { renew?: boolean }, by: string) {
  const now = await getShare();
  const pick = (k: keyof BoardOptions) => (typeof patch[k] === "boolean" ? patch[k]! : now ? !!now[k] : !!DEFAULT_BOARD[k]);
  const next: BoardShare = {
    token: now && !patch.renew ? now.token : Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url"),
    hidePrices: pick("hidePrices"), showDropped: pick("showDropped"), showMap: pick("showMap"),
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

/** The board as the shared page sees it: nothing else from the app goes out. */
export async function sharedBoard(share: BoardShare) {
  const [home, rooms, ideas] = await Promise.all([db.getHome(), db.getCollection("rooms"), db.getCollection("ideas")]);
  return buildBoard(home as Home, rooms as unknown as Room[], ideas as unknown as Idea[], share);
}
