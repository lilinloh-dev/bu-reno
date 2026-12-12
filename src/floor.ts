import type { FloorDecal } from "./pano";
import { PLAN_ROOMS } from "./plan";

/**
 * Where each room's floor sits around the tour camera, so its length and breadth can be drawn on the floor.
 *
 * Measured from the 360° photos (projected straight down onto the floor): `theta` is how far the room's
 * walls are turned from the camera's axes (degrees, from the right of the front photo towards the front),
 * and `u`/`v` are the floor's extent along the room's two axes, in camera heights (about 1.65 m), with the
 * camera at 0, 0. `lu`/`lv` say which plan size goes along each axis ("w" or "d" of PLAN_ROOMS, or a size in mm from the plan).
 */
export type FloorFit = { theta: number; u: [number, number]; v: [number, number]; lu: "w" | "d" | number; lv: "w" | "d" | number };

export const FLOOR: Record<string, FloorFit> = {
  r_bedroom_3: { theta: 34.3, u: [-0.75, 1.03], v: [-1.1, 1.13], lu: "w", lv: "d" },
  r_bedroom_2: { theta: 25.5, u: [-0.96, 0.79], v: [-1.15, 1.02], lu: "w", lv: "d" },
  r_master_bedroom: { theta: -2.5, u: [-0.8, 1.0], v: [-1.62, 1.48], lu: "w", lv: "d" },
  r_living_dining: { theta: -2, u: [-1.45, 1.97], v: [-1.48, 1.57], lu: "w", lv: "d" },
};

/**
 * Rooms where the floor's edges can't be made out reliably in the photos (doors, openings, white tiles):
 * a label with both sizes is laid on the floor just ahead of where you're facing as you arrive.
 */
export const LABEL_ONLY = ["r_corridor", "r_kitchen", "r_service_yard", "r_entrance", "r_common_bathroom", "r_master_bathroom"];
export const hasFloorSizes = (roomId: string) => !!PLAN_ROOMS[roomId] && (roomId in FLOOR || LABEL_ONLY.includes(roomId));

const PX = 420; // canvas pixels per camera height
const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
const m2 = (mm: number) => (Math.round(mm / 10) / 100).toFixed(2);

/** "Kitchen · ≈ 4.20 × 2.70 m" on the floor in front of the viewer, who is facing `yaw`. */
function labelDecal(roomId: string, yaw: number): FloorDecal | null {
  const room = PLAN_ROOMS[roomId];
  if (!room) return null;
  const u: [number, number] = [-0.55, 0.55], v: [number, number] = [0.12, 0.5];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((u[1] - u[0]) * PX);
  canvas.height = Math.round((v[1] - v[0]) * PX);
  const c = canvas.getContext("2d")!, W = canvas.width, H = canvas.height;
  const pad = 0.03 * PX;
  c.fillStyle = "rgba(255,253,249,.94)";
  c.beginPath(); c.roundRect(pad, pad, W - 2 * pad, H - 2 * pad, 0.06 * PX); c.fill();
  c.fillStyle = "#3b2f26"; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `600 ${0.075 * PX}px ${FONT}`;
  c.fillText(room.label, W / 2, H * 0.32);
  c.font = `700 ${0.1 * PX}px ${FONT}`;
  c.fillText(`${room.approx ? "≈ " : ""}${m2(room.w)} × ${m2(room.d)} m`, W / 2, H * 0.66);
  // The label's top points the way the viewer faces: v runs along yaw.
  return { canvas, theta: -yaw, u, v };
}

/** Two dimension lines across the floor, wall to wall, each labelled with the room's size from the plan. */
export function floorDecal(roomId: string, yaw = 0): FloorDecal | null {
  const fit = FLOOR[roomId], room = PLAN_ROOMS[roomId];
  if (!fit) return LABEL_ONLY.includes(roomId) ? labelDecal(roomId, yaw) : null;
  if (!room) return null;
  const [u0, u1] = fit.u, [v0, v1] = fit.v;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((u1 - u0) * PX);
  canvas.height = Math.round((v1 - v0) * PX);
  const c = canvas.getContext("2d")!;
  const X = (u: number) => (u - u0) * PX, Y = (v: number) => (v1 - v) * PX;
  const inset = 0.06, tick = 0.09, head = 0.07;
  // Keep the lines off the spot under the camera: halfway to the wall with more room.
  const vLine = v1 > -v0 ? v1 * 0.55 : v0 * 0.55;
  const uLine = u1 > -u0 ? u1 * 0.55 : u0 * 0.55;
  const label = (k: FloorFit["lu"]) => `${m2(typeof k === "number" ? k : room[k])} m`;

  const line = (a: [number, number], b: [number, number], text: string, up: number) => {
    const [ax, ay] = [X(a[0]), Y(a[1])], [bx, by] = [X(b[0]), Y(b[1])];
    const len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len;
    c.strokeStyle = "#fff"; c.fillStyle = "#fff"; c.lineCap = "round";
    for (const [w, col] of [[0.05 * PX, "rgba(0,0,0,.45)"], [0.022 * PX, "#fff"]] as const) {
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      for (const [px, py, s] of [[ax, ay, 1], [bx, by, -1]] as const) {
        c.beginPath(); c.moveTo(px - dy * tick * PX, py + dx * tick * PX); c.lineTo(px + dy * tick * PX, py - dx * tick * PX); c.stroke();
        c.beginPath(); c.moveTo(px, py);
        c.lineTo(px + s * dx * head * PX * 1.6 - dy * head * PX * 0.6, py + s * dy * head * PX * 1.6 + dx * head * PX * 0.6);
        c.lineTo(px + s * dx * head * PX * 1.6 + dy * head * PX * 0.6, py + s * dy * head * PX * 1.6 - dx * head * PX * 0.6);
        c.closePath(); c.fill();
      }
    }
    // The size, in a pill in the middle of the line, upright for someone standing at the camera.
    c.save();
    c.translate((ax + bx) / 2, (ay + by) / 2);
    c.rotate(up);
    c.font = `700 ${0.1 * PX}px ${FONT}`;
    const tw = c.measureText(text).width, ph = 0.15 * PX, pw = tw + 0.1 * PX;
    c.fillStyle = "rgba(255,253,249,.94)";
    c.beginPath(); c.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2); c.fill();
    c.fillStyle = "#3b2f26"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, 0, 0.01 * PX);
    c.restore();
  };

  // Along u (left–right across the room), at vLine; text faces the camera.
  line([u0 + inset, vLine], [u1 - inset, vLine], label(fit.lu), vLine > 0 ? 0 : Math.PI);
  // Along v (front–back), at uLine.
  line([uLine, v0 + inset], [uLine, v1 - inset], label(fit.lv), uLine > 0 ? Math.PI / 2 : -Math.PI / 2);
  return { canvas, theta: fit.theta, u: fit.u, v: fit.v };
}

/** Calibration aid (not shown to users): a grid every half camera-height, turned theta degrees. */
export function gridDecal(theta: number): FloorDecal {
  const R = 3, canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2 * R * 200;
  const c = canvas.getContext("2d")!, P = (x: number) => (x + R) * 200;
  for (let g = -R; g <= R; g += 0.25) {
    c.strokeStyle = g === 0 ? "#f00" : Number.isInteger(g * 2) ? "#ff0" : "rgba(0,200,255,.8)"; c.lineWidth = g === 0 ? 6 : 3;
    c.beginPath(); c.moveTo(P(g), 0); c.lineTo(P(g), 2 * R * 200); c.moveTo(0, P(-g)); c.lineTo(2 * R * 200, P(-g)); c.stroke();
    if (Number.isInteger(g * 2)) { c.fillStyle = "#f0f"; c.font = "bold 40px sans-serif"; c.fillText(`u${g}`, P(g) + 4, P(0) - 6); c.fillText(`v${g}`, P(0) + 6, P(-g) - 4); }
  }
  return { canvas, theta, u: [-R, R], v: [-R, R] };
}
