import * as THREE from "three";
import type { Skin } from "./furniture3d";

/** Pictures drawn onto furniture parts in the 3D view (Part.skin): brushed metal, a fridge's screen, controls and logo,
 *  and a bed's cloth, quilting and label. */

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  return c;
}

const FONT = "Arial, Helvetica, sans-serif";

/** Black brushed steel over a whole front: lighter towards the top left, as it catches the light, with fine level grain. */
function brushed(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, H = g.canvas.height;
  const down = g.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of [[0, "#56575a"], [0.3, "#424346"], [0.55, "#313236"], [0.75, "#28282d"], [1, "#242329"]] as const) down.addColorStop(at, c);
  g.fillStyle = down; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.08, H * 0.05, 0, W * 0.08, H * 0.05, H * 0.4);
  glow.addColorStop(0, "rgba(190,190,195,.5)"); glow.addColorStop(0.5, "rgba(165,165,170,.17)"); glow.addColorStop(1, "rgba(150,150,155,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // The same grain every time.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) {
    const len = W * (0.08 + rnd() * 0.4);
    g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd() * 0.022})` : `rgba(0,0,0,${rnd() * 0.04})`;
    g.fillRect(rnd() * (W + len) - len, rnd() * H, len, 1);
  }
}

/** The 9" screen's home page. */
function screen(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, H = g.canvas.height;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#36425f"); bg.addColorStop(0.45, "#1b2a55"); bg.addColorStop(1, "#101a3c");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = "#b9c4dd"; g.font = `22px ${FONT}`; g.fillText("Food List", 40, 92);
  g.fillStyle = "#fff"; g.font = `700 31px ${FONT}`; g.fillText("Add food and manage", 40, 145); g.fillText("it efficiently", 40, 187);
  const foods = ["#b9a8a6", "#b8322f", "#7fa63a", "#b0713f", "#d9dccf", ""];
  foods.forEach((c, i) => {
    const x = 78 + (i % 3) * 102, y = 268 + Math.floor(i / 3) * 96;
    g.fillStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.roundRect(x - 36, y - 36, 72, 72, 24); g.fill();
    g.fillStyle = c || "#fff";
    if (!c) { g.fillRect(x - 11, y - 2, 22, 4); g.fillRect(x - 2, y - 11, 4, 22); return; }
    g.beginPath();
    if (i === 4) g.roundRect(x - 9, y - 26, 18, 52, 7); else g.ellipse(x, y, 23, i % 2 ? 19 : 16, i * 0.5, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = "rgba(150,170,215,.28)";
  g.beginPath(); g.roundRect(395, 62, 335, 340, 26); g.fill();
  g.beginPath(); g.roundRect(752, 62, 60, 340, 26); g.fill();
  const dot = (x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  dot(455, 158, 15, "#8f9bb8"); dot(500, 200, 25, "#6d83c9"); dot(630, 130, 17, "#7e93c4"); dot(668, 190, 23, "#5b74bd"); dot(455, 158, 7, "#e9c46a");
  dot(562, 180, 50, "#1f6fe0");
  g.strokeStyle = "#fff"; g.lineWidth = 7; g.lineCap = "round";
  for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3 + Math.PI / 6; g.beginPath(); g.moveTo(562 - 21 * Math.cos(a), 180 - 21 * Math.sin(a)); g.lineTo(562 + 21 * Math.cos(a), 180 + 21 * Math.sin(a)); g.stroke(); }
  g.textAlign = "center"; g.fillStyle = "#e6ecfa"; g.font = `20px ${FONT}`;
  g.fillText("Control various devices with", 562, 278); g.fillText("SmartThings Hub", 562, 304);
  g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.roundRect(507, 332, 110, 42, 20); g.fill();
  g.fillStyle = "#17213f"; g.font = `700 18px ${FONT}`; g.fillText("Get started", 562, 359);
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(732, 22); g.lineTo(746, 35); g.lineTo(742, 35); g.lineTo(742, 48); g.lineTo(722, 48); g.lineTo(722, 35); g.lineTo(718, 35); g.fill();
}

/** The dispenser's touch panel. */
function controls(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = "#1b1b1f"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#d5d5da"; g.fillStyle = "#d5d5da"; g.lineWidth = 3;
  g.fillRect(W * 0.18, H * 0.24, W * 0.14, 5);
  // Water, cubed ice, crushed ice.
  g.beginPath(); g.moveTo(W * 0.25, H * 0.44); g.quadraticCurveTo(W * 0.34, H * 0.66, W * 0.25, H * 0.7); g.quadraticCurveTo(W * 0.16, H * 0.66, W * 0.25, H * 0.44); g.stroke();
  g.strokeRect(W * 0.46, H * 0.48, W * 0.08, W * 0.08);
  for (const [x, y] of [[0.72, 0.48], [0.78, 0.48], [0.75, 0.6]]) g.strokeRect(W * x, H * y, W * 0.035, W * 0.035);
}

function samsung(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = "#e4e4e8"; g.font = `900 ${H * 0.86}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("SAMSUNG", W / 2, H * 0.54, W * 0.98);
}

/** Greys worked out dot by dot (0–1), for cloth that repeats without a seam. */
function dots(g: CanvasRenderingContext2D, at: (u: number, v: number) => number) {
  const W = g.canvas.width, H = g.canvas.height, img = g.createImageData(W, H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(1, at(x / W, y / H))) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

/** Upholstery: a plain weave with uneven, mostly upright threads. */
function weave(g: CanvasRenderingContext2D) {
  const W = g.canvas.width;
  dots(g, (u, v) => 0.9 + 0.045 * Math.sin(u * 128 * 2 * Math.PI) + 0.035 * Math.sin(v * 128 * 2 * Math.PI));
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * W, y = rnd() * W, len = 8 + rnd() * 46;
    g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd() * 0.3})` : `rgba(70,50,30,${rnd() * 0.16})`;
    for (const dy of [0, -W]) g.fillRect(x, y + dy, 2, len);
  }
}

/** The Mysa's quilting: fine ribs flowing in overlapping waves, each wave cutting across the ribs of the one behind. */
function quilt(g: CanvasRenderingContext2D) {
  const T = 2 * Math.PI, N = 5, RIBS = 60;
  const crest = (k: number, u: number) => k / N + 0.07 * Math.sin(T * (u + k * 0.37)) + 0.03 * Math.sin(T * (2 * u + k * 0.61));
  dots(g, (u, v) => {
    // The front-most wave whose crest is above this dot, looking past the edge so the pattern repeats.
    let k = 2 * N;
    while (crest(((k % N) + N) % N, u) + Math.floor(k / N) > v) k--;
    const i = ((k % N) + N) % N, deep = v - crest(i, u) - Math.floor(k / N);
    const bend = 0.055 * Math.sin(T * (u + i * 0.37 + 0.18)) + 0.03 * Math.sin(T * (2 * u + i * 0.23));
    const rib = Math.abs(Math.sin(Math.PI * RIBS * (v - bend)));
    return 0.8 + 0.2 * Math.min(1, rib * 1.5) - 0.1 * Math.exp(-deep * 220);
  });
}

/** The mattress's label. */
function mysa(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, H = g.canvas.height;
  g.fillStyle = "#7f878d"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#9aa3a9"; g.fillRect(0, H * 0.36, W, H * 0.64);
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.46 + i * 0.055) + 9 * Math.sin(x / 45 + i * 0.35)); g.stroke(); }
  g.fillStyle = "#1f2326"; g.font = `900 ${H * 0.1}px ${FONT}`; g.fillText("WOOSA", W * 0.06, H * 0.2);
  g.font = `${H * 0.17}px ${FONT}`; g.fillText("mysa", W * 0.56, H * 0.24);
}

/** Skins that repeat over a part, and how wide one repeat is (metres). */
export const CLOTH: Partial<Record<Skin, number>> = { weave: 0.4, quilt: 1.2 };

const DRAW: Record<Skin, [number, number, (g: CanvasRenderingContext2D) => void]> = {
  brushed: [1024, 3072, brushed], screen: [792, 456, screen], controls: [364, 168, controls], samsung: [368, 96, samsung],
  weave: [512, 512, weave], quilt: [1024, 1024, quilt], mysa: [512, 330, mysa],
};
const made = new Map<Skin, HTMLCanvasElement>();

/** The skin's texture; the picture itself is drawn once and kept. */
export function skinTexture(skin: Skin) {
  if (!made.has(skin)) made.set(skin, canvas(...DRAW[skin]));
  const tex = new THREE.CanvasTexture(made.get(skin)!);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (CLOTH[skin]) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
