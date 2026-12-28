import * as THREE from "three";

/** A Merry Christmas film for the TV in the 3D view, drawn here frame by frame: a tree with lights, snow and a greeting. No sound. */

const W = 960, H = 540, LIGHTS = ["#ff5a4e", "#ffd257", "#57c7ff", "#7dea7a", "#ff8fd0"];
/** The same "random" numbers every time, 0–1. */
const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath(); g.fill();
}

function frame(g: CanvasRenderingContext2D, t: number) {
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#0b1a3d"); sky.addColorStop(1, "#33538a");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(t * 1.3 + i))})`; g.fillRect(rnd(i) * W, rnd(i + 99) * 300, 2.5, 2.5); }
  g.fillStyle = "#fdf3cf"; g.beginPath(); g.arc(835, 95, 42, 0, 7); g.fill();
  // A sleigh crossing the sky every 14 seconds.
  const sx = ((t / 14) % 1) * (W + 500) - 300, sy = 105 + 22 * Math.sin(t);
  g.font = "44px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.save(); g.scale(-1, 1); ["🦌", "🦌", "🛷", "🎅"].forEach((c, i) => g.fillText(c, -(sx - Math.min(i, 2) * 58), sy + (i === 3 ? -20 : 6 * Math.sin(t * 6 + i)))); g.restore();
  for (const [c, y, a, s] of [["#c9d8ef", 430, 26, 130], ["#f4f8ff", 465, 18, 200]] as const) {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, y + a * Math.sin(x / s + y));
    g.lineTo(W, H); g.fill();
  }
  // The tree, its lights and the star.
  g.fillStyle = "#6b4527"; g.fillRect(212, 438, 36, 50);
  [[150, 445, 175], [118, 360, 165], [84, 270, 140]].forEach(([half, base, tall], i) => {
    g.fillStyle = ["#17603a", "#1c7044", "#22824f"][i];
    g.beginPath(); g.moveTo(230, base - tall); g.lineTo(230 + half, base); g.quadraticCurveTo(230, base + 24, 230 - half, base); g.fill();
    for (let k = 0; k < 7; k++) {
      const u = (k + 0.5) / 7, on = Math.sin(t * 4 + k * 2 + i) > -0.2, c = LIGHTS[(k + i) % LIGHTS.length];
      g.fillStyle = c; g.shadowColor = c; g.shadowBlur = on ? 22 : 0; g.globalAlpha = on ? 1 : 0.35;
      g.beginPath(); g.arc(230 + (u - 0.5) * half * 1.45, base - 22 - 16 * Math.sin(u * 9 + i), 7, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  });
  g.fillStyle = "#ffd84d"; g.shadowColor = "#ffd84d"; g.shadowBlur = 24 + 14 * Math.sin(t * 3); star(g, 230, 125, 30); g.shadowBlur = 0;
  g.font = "52px sans-serif"; g.fillText("🎁", 120, 480); g.fillText("🎁", 335, 488); g.fillText("⛄", 880, 455);
  // The greeting, letter by letter, then it stays.
  const text = "Merry Christmas", n = Math.min(text.length, Math.floor((t % 16) * 6));
  g.textAlign = "left"; g.font = "italic 700 74px Georgia, 'Times New Roman', serif";
  g.fillStyle = "#fff"; g.shadowColor = "rgba(255,90,78,.9)"; g.shadowBlur = 18; g.fillText(text.slice(0, n), 370, 285); g.shadowBlur = 0;
  if (n === text.length) { g.font = "34px Georgia, 'Times New Roman', serif"; g.fillStyle = "#ffe9a8"; g.fillText("from our home to yours", 455, 350); }
  g.fillStyle = "rgba(255,255,255,.9)";
  for (let i = 0; i < 110; i++) {
    const z = 1.5 + rnd(i + 7) * 3.5, y = (rnd(i + 31) * H + t * 22 * z) % H, x = (rnd(i + 53) * W + 24 * Math.sin(t * 0.8 + i) + W) % W;
    g.beginPath(); g.arc(x, y, z, 0, 7); g.fill();
  }
}

let film: { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D; last: number } | null = null;
/** The film's picture, drawn up to `t` seconds (at most 15 times a second). Shared by every TV and scene. */
export function christmasFilm(t: number) {
  if (!film) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    film = { tex, g: c.getContext("2d")!, last: -1 };
  }
  if (Math.abs(t - film.last) >= 1 / 15) { film.last = t; frame(film.g, t); film.tex.needsUpdate = true; }
  return film.tex;
}
