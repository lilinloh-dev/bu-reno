import * as THREE from "three";

/** A Happy New Year 2027 film for the TV in the 3D view, drawn here frame by frame: fireworks over a city bay at night, mirrored in
 *  the water, two people watching from the promenade, the greeting, and a countdown before it starts over. No sound. */

const W = 1280, H = 720, SHORE = 500, QUAY = 640, ROUND = 32, COUNT = 5;
const COLOURS = ["255,196,84", "255,110,120", "110,200,255", "190,140,255", "120,240,180", "255,150,220", "255,240,205"];
/** The same "random" numbers every time, 0–1. */
const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const layer = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c.getContext("2d")!; };

/** What never moves: the night sky, the skyline with its lit windows, the water and the promenade. */
function backdrop() {
  const g = layer(), sky = g.createLinearGradient(0, 0, 0, SHORE);
  sky.addColorStop(0, "#050a24"); sky.addColorStop(0.55, "#1b1c52"); sky.addColorStop(0.85, "#5a3170"); sky.addColorStop(1, "#b25a72");
  g.fillStyle = sky; g.fillRect(0, 0, W, SHORE);
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + 0.6 * rnd(i + 5)})`; g.fillRect(rnd(i) * W, rnd(i + 200) * 330, 1.8, 1.8); }
  const windows = (x: number, y: number, w: number, h: number, seed: number) => {
    for (let r = 0; r * 11 + 10 < h; r++) for (let c = 0; c * 9 + 9 < w; c++) {
      const k = rnd(seed + r * 31 + c * 7);
      if (k > 0.45) { g.fillStyle = k > 0.88 ? "rgba(170,215,255,.8)" : `rgba(255,214,140,${0.25 + 0.6 * k})`; g.fillRect(x + 5 + c * 9, y + 6 + r * 11, 4, 5); }
    }
  };
  // Far towers, hazy, then the near ones with their windows lit.
  g.fillStyle = "#3a2a5e";
  for (let i = 0; i < 34; i++) { const h = 40 + 95 * rnd(i + 40); g.fillRect(i * 39 - 8, SHORE - h, 34, h); }
  for (let i = 0, x = 300; x < 850; i++) {
    const w = 38 + 30 * rnd(i + 70), h = 60 + 100 * rnd(i + 90) * (1 - Math.abs(x - 560) / 700);
    g.fillStyle = "#11143a"; g.fillRect(x, SHORE - h, w, h);
    if (rnd(i + 11) > 0.6) g.fillRect(x + w / 2 - 1.5, SHORE - h - 26, 3, 26);
    windows(x, SHORE - h, w, h, i * 97); x += w + 5;
  }
  // Three towers under one long sky deck.
  g.fillStyle = "#11143a";
  for (let i = 0; i < 3; i++) {
    const x = 925 + i * 82;
    g.beginPath(); g.moveTo(x, SHORE); g.lineTo(x + 8, SHORE - 150); g.lineTo(x + 46, SHORE - 150); g.lineTo(x + 56, SHORE); g.fill();
    windows(x + 5, SHORE - 146, 46, 146, 900 + i * 50); g.fillStyle = "#11143a";
  }
  g.beginPath(); g.moveTo(905, SHORE - 160); g.quadraticCurveTo(1030, SHORE - 176, 1175, SHORE - 166); g.quadraticCurveTo(1150, SHORE - 148, 920, SHORE - 148); g.fill();
  g.strokeStyle = "#ffd98a"; g.lineWidth = 2; g.beginPath(); g.moveTo(912, SHORE - 156); g.quadraticCurveTo(1030, SHORE - 166, 1162, SHORE - 160); g.stroke();
  // The big wheel.
  g.strokeStyle = "rgba(190,170,255,.9)"; g.lineWidth = 3; g.beginPath(); g.arc(170, SHORE - 88, 78, 0, 7); g.stroke();
  g.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7, x = 170 + 78 * Math.cos(a), y = SHORE - 88 + 78 * Math.sin(a);
    g.beginPath(); g.moveTo(170, SHORE - 88); g.lineTo(x, y); g.stroke(); g.fillStyle = "#ffe2a0"; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
  }
  g.lineWidth = 5; g.strokeStyle = "#1a1c48"; g.beginPath(); g.moveTo(132, SHORE); g.lineTo(170, SHORE - 88); g.lineTo(208, SHORE); g.stroke();
  g.fillStyle = "#0c0e2c"; g.fillRect(0, SHORE - 7, W, 7);
  for (let i = 0; i < 64; i++) { g.fillStyle = "#ffdf9c"; g.fillRect(i * 20 + 6, SHORE - 6, 3, 3); }
  // The bay, with the skyline upside down in it.
  g.save(); g.beginPath(); g.rect(0, SHORE, W, H - SHORE); g.clip();
  g.translate(0, SHORE); g.scale(1, -0.72); g.drawImage(g.canvas, 0, 0, W, SHORE, 0, -SHORE, W, SHORE); g.restore();
  const sea = g.createLinearGradient(0, SHORE, 0, H);
  sea.addColorStop(0, "rgba(10,12,46,.45)"); sea.addColorStop(1, "rgba(5,8,32,.9)");
  g.fillStyle = sea; g.fillRect(0, SHORE, W, H - SHORE);
  return g.canvas;
}

/** The promenade in front: a railing, and two people arm in arm looking out over the bay. */
function people() {
  const out = layer(), g = layer();
  g.fillStyle = "#04061a"; g.fillRect(0, QUAY + 36, W, H);
  g.strokeStyle = "#04061a"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, QUAY); g.lineTo(W, QUAY); g.stroke();
  g.lineWidth = 3; g.beginPath();
  for (let x = 10; x < W; x += 26) { g.moveTo(x, QUAY); g.lineTo(x, QUAY + 40); }
  g.stroke();
  const x = 640;
  // His back: head, shoulders and legs; then hers, with long hair and a dress, her head on his shoulder.
  g.beginPath(); g.arc(x + 24, QUAY - 74, 14, 0, 7); g.fill();
  g.beginPath(); g.roundRect(x + 2, QUAY - 58, 45, 72, 15); g.fill(); g.fillRect(x + 8, QUAY + 5, 14, 60); g.fillRect(x + 27, QUAY + 5, 14, 60);
  g.beginPath(); g.ellipse(x - 13, QUAY - 58, 12.5, 14, 0.25, 0, 7); g.fill();
  g.beginPath(); g.moveTo(x - 26, QUAY - 58); g.quadraticCurveTo(x - 32, QUAY - 26, x - 22, QUAY - 16); g.lineTo(x - 2, QUAY - 18); g.lineTo(x, QUAY - 56); g.fill();
  g.beginPath(); g.roundRect(x - 31, QUAY - 44, 36, 48, 13); g.fill();
  g.beginPath(); g.moveTo(x - 27, QUAY - 8); g.lineTo(x + 2, QUAY - 8); g.lineTo(x + 11, QUAY + 42); g.lineTo(x - 38, QUAY + 42); g.fill();
  // One warm edge round them all, from the fireworks' light.
  out.shadowColor = "rgba(255,190,120,.9)"; out.shadowBlur = 8; out.drawImage(g.canvas, 0, 0);
  return out.canvas;
}

/** One shell: it climbs for a second, then opens and falls. */
function shell(g: CanvasRenderingContext2D, seed: number, age: number, big: number, lane: number) {
  // To the left, the right, and now and then the middle, so the greeting stays readable.
  const x = lane === 4 ? 420 + 440 * rnd(seed) : lane % 2 ? W - 80 - 290 * rnd(seed) : 80 + 290 * rnd(seed), y = 75 + 190 * rnd(seed + 1);
  const c = COLOURS[Math.floor(rnd(seed + 2) * COLOURS.length)], c2 = COLOURS[Math.floor(rnd(seed + 9) * COLOURS.length)];
  if (age < 1) {
    const u = 1 - (1 - age) ** 2, py = SHORE - (SHORE - y) * u, tail = g.createLinearGradient(0, py, 0, py + 60);
    tail.addColorStop(0, "rgba(255,230,170,.95)"); tail.addColorStop(1, "rgba(255,190,110,0)");
    g.fillStyle = tail; g.fillRect(x - 1.5, py, 3, Math.min(60, SHORE - py));
    return;
  }
  const s = age - 1, life = 2.6, fade = 1 - s / life;
  if (fade <= 0) return;
  if (s < 0.45) {
    const f = g.createRadialGradient(x, y, 0, x, y, 260 * big); f.addColorStop(0, `rgba(${c},${0.55 * (1 - s / 0.45)})`); f.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = f; g.fillRect(x - 260 * big, y - 260 * big, 520 * big, 520 * big);
  }
  const kind = Math.floor(rnd(seed + 4) * 3), n = kind === 1 ? 44 : 84, far = (125 + 60 * rnd(seed + 5)) * big;
  const at = (i: number, q: number) => {
    const a = (i / n) * Math.PI * 2 * (kind === 1 ? 1 : 5.1), v = kind === 1 ? 1 : Math.sqrt(rnd(seed + i * 1.7)), r = far * v * (1 - Math.exp(-2.6 * q));
    return [x + r * Math.cos(a), y + r * Math.sin(a) + (kind === 2 ? 34 : 17) * q * q] as const;
  };
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const p = at(i, s), q = at(i, Math.max(0, s - (kind === 2 ? 0.42 : 0.17))), twinkle = s > 1.3 && rnd(i + Math.floor(s * 14)) > 0.6 ? 0.25 : 1;
    g.strokeStyle = `rgba(${i % 3 ? c : c2},${Math.min(1, 1.3 * fade) * twinkle})`; g.lineWidth = 2.6 * big;
    g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.stroke();
    g.fillStyle = `rgba(255,250,235,${fade * twinkle})`; g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);
  }
}

function frame({ g, fire, back, front }: Film, t: number) {
  const now = t % ROUND, left = ROUND - now, counting = left <= COUNT;
  // Fireworks on a layer of their own, so the water can mirror them. Fewer during the countdown, a big salute at midnight.
  fire.clearRect(0, 0, W, H); fire.globalCompositeOperation = "lighter";
  for (let l = 0; l < 10; l++) {
    const every = 3.9 + l * 0.23, u = t + l * 1.37 + 40, k = Math.floor(u / every);
    if (!counting || l < 1) shell(fire, k * 17 + l * 101, u - k * every, 1, l);
  }
  if (now < 4) for (let i = 0; i < 7; i++) shell(fire, 500 + i * 13, now + 1 - i * 0.12, 1.35, i);
  g.drawImage(back, 0, 0); g.save(); g.globalCompositeOperation = "lighter"; g.drawImage(fire.canvas, 0, 0, W, SHORE, 0, 0, W, SHORE);
  g.globalAlpha = 0.5;
  for (let y = 0; y < H - SHORE; y += 5) g.drawImage(fire.canvas, 0, Math.max(0, SHORE - y / 0.42 - 12), W, 12, (3 + y / 22) * Math.sin(y * 0.33 + t * 2.4), SHORE + y, W, 5);
  g.restore();
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,220,170,${0.07 + 0.13 * Math.abs(Math.sin(t + i * 2))})`; g.fillRect(rnd(i + 300) * W, SHORE + 8 + rnd(i + 400) * 130, 24 + 50 * rnd(i), 1.6); }
  g.drawImage(front, 0, 0);
  // The greeting in gold, or the last seconds of the year.
  const shade = g.createRadialGradient(W / 2, 235, 30, W / 2, 235, 400);
  shade.addColorStop(0, "rgba(5,8,34,.62)"); shade.addColorStop(1, "rgba(5,8,34,0)");
  g.fillStyle = shade; g.fillRect(0, 0, W, SHORE);
  const gold = g.createLinearGradient(0, 120, 0, 360);
  gold.addColorStop(0, "#fff6cf"); gold.addColorStop(0.45, "#ffd36b"); gold.addColorStop(0.75, "#e79a2e"); gold.addColorStop(1, "#ffe9a8");
  const write = (text: string, y: number, font: string, size: number) => {
    g.save(); g.translate(W / 2, y); g.scale(size, size); g.translate(-W / 2, -y);
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = gold;
    g.shadowColor = "rgba(255,176,60,.85)"; g.shadowBlur = 26 + 8 * Math.sin(t * 2.5); g.fillText(text, W / 2, y); g.restore();
  };
  const serif = "Georgia, 'Times New Roman', serif";
  if (counting) { const beat = left % 1; write(String(Math.ceil(left)), 245, `700 250px ${serif}`, 0.8 + 0.35 * beat); return; }
  const pop = (from: number) => { const u = Math.min(1, Math.max(0, (now - from) / 0.6)); return 1 + 0.25 * (1 - u) ** 2; };
  write("Happy New Year", 155, `italic 700 92px ${serif}`, pop(0));
  write("2027", 295, `700 190px ${serif}`, pop(0.2));
}

interface Film { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D; fire: CanvasRenderingContext2D; back: HTMLCanvasElement; front: HTMLCanvasElement; last: number }
let film: Film | null = null;
/** The film's picture, drawn up to `t` seconds (at most 20 times a second). Shared by every TV and scene. */
export function newYearFilm(t: number) {
  if (!film) {
    const g = layer(), tex = new THREE.CanvasTexture(g.canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    film = { tex, g, fire: layer(), back: backdrop(), front: people(), last: -1 };
  }
  if (Math.abs(t - film.last) >= 1 / 20) { film.last = t; frame(film, t); film.tex.needsUpdate = true; }
  return film.tex;
}
