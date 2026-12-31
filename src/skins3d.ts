import * as THREE from "three";
import type { Skin } from "./furniture3d";

/** Pictures drawn onto furniture parts in the 3D view (Part.skin): brushed metal, a fridge's screen, controls and logo,
 *  a bed's cloth, quilting and label, and a washer's control panel, dial and drum, and a water heater's display. */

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

/** The washer dryer's control strip (592 × 86 mm): the detergent drawer with the logo, then the buttons and display. */
function washer(g: CanvasRenderingContext2D) {
  const k = g.canvas.width / 592, W = 592, H = 86;
  g.scale(k, k);
  g.fillStyle = "#101012"; g.fillRect(0, 0, W, H);
  const sheen = g.createLinearGradient(0, 0, 190, 80);
  sheen.addColorStop(0, "#8b8c8f"); sheen.addColorStop(0.35, "#4b4c4f"); sheen.addColorStop(0.75, "#1c1c1f"); sheen.addColorStop(1, "#121214");
  g.fillStyle = sheen; g.fillRect(0, 0, 224, H);
  g.fillStyle = "#000"; g.fillRect(223.5, 0, 1.6, H); g.fillStyle = "#4a4b4f"; g.fillRect(225.1, 0, 0.7, H);
  g.strokeStyle = "#45464a"; g.lineWidth = 1; g.strokeRect(0.5, 0.5, W - 1, H - 1);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#b9babd"; g.font = `900 9.6px ${FONT}`; g.fillText("SAMSUNG", 108, 44, 54);
  // Power, and start / pause.
  g.strokeStyle = "#77787c"; g.fillStyle = "#77787c"; g.lineWidth = 0.9; g.lineCap = "round";
  g.beginPath(); g.arc(244, 44, 4.6, -Math.PI * 0.3, Math.PI * 1.3); g.moveTo(244, 37.5); g.lineTo(244, 43); g.stroke();
  g.beginPath(); g.moveTo(342, 39.5); g.lineTo(342, 48.5); g.lineTo(348.5, 44); g.closePath(); g.moveTo(350.5, 39.5); g.lineTo(350.5, 48.5); g.moveTo(353, 39.5); g.lineTo(353, 48.5); g.stroke();
  // Display.
  g.fillStyle = "#17181b"; g.fillRect(374, 26, 158, 31);
  g.fillStyle = "#f4f5f7";
  for (let i = 0; i < 9; i++) g.fillRect(391 + i * 2.8, 31, i ? 1.4 : 2, 1);
  g.font = `700 8.5px ${FONT}`; g.fillText("Cotton", 402, 39.5); g.font = `700 4px ${FONT}`; g.fillText("Cotton & linen", 402, 48);
  // Seven-segment figures.
  const lit: Record<string, string> = { 4: "bcfg", 0: "abcdef", 2: "abged", 1: "bc" };
  const digit = (c: string, x: number, y: number) => {
    const w = 5, h = 6, s: Record<string, number[]> = { a: [0, 0, w, 0], b: [w, 0, w, h], c: [w, h, w, 2 * h], d: [0, 2 * h, w, 2 * h], e: [0, h, 0, 2 * h], f: [0, 0, 0, h], g: [0, h, w, h] };
    g.beginPath(); for (const q of lit[c]) { const [x0, y0, x1, y1] = s[q]; g.moveTo(x + x0, y + y0); g.lineTo(x + x1, y + y1); } g.stroke();
  };
  g.strokeStyle = "#f4f5f7"; g.lineWidth = 1.3;
  [["4", 436], ["0", 444], ["2", 468], ["1", 484], ["4", 492], ["0", 500], ["0", 508]].forEach(([c, x]) => digit(c as string, x as number, 36));
  g.lineWidth = 0.8;
  for (const r of [1.5, 3, 4.5]) { g.beginPath(); g.arc(519, 37, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
  // Buttons under it: options, temperature, rinse, spin and dry.
  g.strokeStyle = g.fillStyle = "#c9cacd"; g.lineWidth = 0.9;
  g.beginPath(); g.arc(402, 65, 1.9, 0, 7); g.stroke();
  g.beginPath(); g.arc(442, 67.5, 1.7, 0, 7); g.fill(); g.fillRect(441.2, 60.5, 1.6, 7);
  g.beginPath(); g.moveTo(466, 62); g.lineTo(467.5, 68); g.lineTo(474.5, 68); g.lineTo(476, 62); g.moveTo(467, 64); g.quadraticCurveTo(469, 62.5, 471, 64); g.quadraticCurveTo(473, 65.5, 475, 64); g.stroke();
  g.beginPath(); g.arc(497, 65, 3.2, 0, 7); g.stroke(); g.beginPath(); g.arc(497, 65, 1.3, 0, 5); g.stroke();
  g.beginPath(); g.arc(520, 66.5, 2.4, 0, 7); g.moveTo(520, 60); g.lineTo(521.8, 64.5); g.stroke();
  // Dim ones on the far right.
  g.fillStyle = "#55565a"; g.font = `700 4px ${FONT}`; g.fillText("AI", 547, 35); g.fillText("Smart", 547, 58); g.fillText("Control", 547, 63);
}

/** A round glossy black door catching the light at its upper left. */
function gloss(g: CanvasRenderingContext2D) {
  const W = g.canvas.width;
  g.fillStyle = "#0c0c0e"; g.fillRect(0, 0, W, W);
  const light = g.createRadialGradient(W * 0.16, W * 0.16, 0, W * 0.16, W * 0.16, W * 0.42);
  light.addColorStop(0, "#77787c"); light.addColorStop(0.45, "#38393d"); light.addColorStop(1, "rgba(12,12,14,0)");
  g.fillStyle = light; g.fillRect(0, 0, W, W);
}

/** The dial's spun-metal face. */
function knob(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, c = g.createConicGradient(0.4, W / 2, W / 2);
  for (const [at, v] of [[0, 120], [0.12, 235], [0.24, 130], [0.38, 215], [0.5, 125], [0.62, 245], [0.76, 135], [0.88, 205], [1, 120]]) c.addColorStop(at, `rgb(${v},${v},${v + 3})`);
  g.fillStyle = c; g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 7); g.fill();
}

/** The back of the drum: steel with three dark hollows between its arms, and the hub. */
function drum(g: CanvasRenderingContext2D) {
  const W = g.canvas.width, c = W / 2;
  const steel = g.createRadialGradient(c, c, 0, c, c, c);
  steel.addColorStop(0, "#e4e6e9"); steel.addColorStop(0.5, "#b4b7bb"); steel.addColorStop(1, "#80838a");
  g.fillStyle = steel; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  for (let k = 0; k < 3; k++) {
    g.save(); g.translate(c, c); g.rotate((k * 2 * Math.PI) / 3);
    const dark = g.createLinearGradient(0, -c * 0.15, 0, -c * 0.8);
    dark.addColorStop(0, "#2e3035"); dark.addColorStop(1, "#777a80");
    g.fillStyle = dark; g.beginPath(); g.moveTo(0, -c * 0.17);
    g.bezierCurveTo(c * 0.2, -c * 0.25, c * 0.5, -c * 0.55, c * 0.42, -c * 0.72);
    g.quadraticCurveTo(0, -c * 0.95, -c * 0.42, -c * 0.72); g.bezierCurveTo(-c * 0.5, -c * 0.55, -c * 0.2, -c * 0.25, 0, -c * 0.17); g.fill();
    g.fillStyle = "rgba(40,42,46,.75)"; g.rotate(Math.PI / 3);
    for (let r = 0.3; r < 0.95; r += 0.08) for (const dx of [-0.05, 0, 0.05]) { g.beginPath(); g.arc(dx * c, -r * c, 2.4, 0, 7); g.fill(); }
    g.restore();
  }
  g.fillStyle = "#eef0f2"; g.beginPath(); g.arc(c, c, c * 0.12, 0, 7); g.fill();
  g.strokeStyle = "#8d9095"; g.lineWidth = 3; g.stroke();
}

/** The gas water heater's glass, 300 × 340 mm, see-through round what's printed on it: logo, display and touch buttons. */
function heater(g: CanvasRenderingContext2D) {
  // In mm: x from the left, z up from the heater's underside (this picture runs from 56 to 396).
  g.scale(g.canvas.width / 300, g.canvas.height / 340); g.translate(0, 396); g.lineCap = g.lineJoin = "round";
  const line = (w: number, ...p: [number, number][]) => { g.lineWidth = w; g.beginPath(); for (const [x, z] of p) g.lineTo(x, -z); g.stroke(); };
  const ring = (x: number, z: number, r: number, from: number, to: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(x, -z, r, from, to); g.stroke(); };
  const dot = (x: number, z: number, r: number) => { g.beginPath(); g.arc(x, -z, r, 0, 7); g.fill(); };
  // "life", its e a ring closing on a dot, over "by City Energy".
  g.strokeStyle = g.fillStyle = "#24232b";
  line(2.5, [137, 358], [137, 344]); line(2.5, [142.2, 353.5], [142.2, 344]); dot(142.2, 358, 1.4);
  g.lineWidth = 2.5; g.beginPath(); g.moveTo(148.2, -344); g.lineTo(148.2, -354.5); g.quadraticCurveTo(148.2, -359.5, 151.3, -360); g.stroke(); line(2, [145.6, 354.3], [151, 354.3]);
  ring(159, 349.8, 6, 0.1, 5.5, 2.8); dot(160.3, 350.3, 2.1); line(2, [160.3, 350.3], [163.6, 353.2]);
  g.font = `600 3px ${FONT}`; g.fillText("by", 135, -337.2); ring(142, 338.1, 1.7, 0.1, 5.5, 0.9); g.fillText("CityEnergy", 144.8, -337.2, 15);
  // 42 °C, with the shower, flame, fan and Wi-Fi signs.
  g.strokeStyle = g.fillStyle = "#ffffff";
  line(1.6, [127.2, 156], [127.2, 139.6], [144.2, 139.6]); line(1.6, [144.2, 156], [144.2, 123]);
  line(1.6, [151, 156.8], [167.4, 156.8], [167.4, 139.6], [150.4, 139.6], [150.4, 122.4], [166.4, 122.4]);
  line(1.4, [189.4, 134], [180, 134], [180, 122.8], [189.4, 122.8]); ring(177.6, 135.4, 1, 0, 7, 0.6);
  g.globalAlpha = 0.8;
  for (const r of [2, 4, 6]) ring(182, 150.4, r, -2.35, -0.8, 0.9); dot(182, 150.2, 0.8);
  line(1.2, [111, 156], [116.4, 156]); for (const x of [111.6, 113.7, 115.8]) line(0.7, [x, 153.6], [x, 150.6]);
  g.lineWidth = 0.7; g.beginPath(); g.moveTo(113.7, -143.4); g.quadraticCurveTo(118.2, -137, 113.7, -136.6); g.quadraticCurveTo(109.2, -137, 113.7, -143.4); g.stroke();
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4, x = 3 * Math.cos(a), z = 3 * Math.sin(a); line(0.7, [113.7 - x, 127 - z], [113.7 + x, 127 + z]); }
  g.globalAlpha = 1;
  // Minus, power and plus.
  g.strokeStyle = "#4d565c";
  line(0.8, [97.5, 68], [106.5, 68]); line(0.8, [193.5, 68], [202.5, 68]); line(0.8, [198, 63.5], [198, 72.5]);
  ring(150, 68, 4.7, -1.1, 4.25, 0.8); line(0.8, [150, 72.8], [150, 69.8]);
}

/** Skins that repeat over a part, and how wide one repeat is (metres). */
export const CLOTH: Partial<Record<Skin, number>> = { weave: 0.4, quilt: 1.2 };

const DRAW: Record<Skin, [number, number, (g: CanvasRenderingContext2D) => void]> = {
  brushed: [1024, 3072, brushed], screen: [792, 456, screen], controls: [364, 168, controls], samsung: [368, 96, samsung],
  weave: [512, 512, weave], quilt: [1024, 1024, quilt], mysa: [512, 330, mysa],
  washer: [2368, 344, washer], gloss: [256, 256, gloss], knob: [256, 256, knob], drum: [512, 512, drum], heater: [1200, 1360, heater],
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
