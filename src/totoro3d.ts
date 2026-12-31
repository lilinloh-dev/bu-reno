import type { Part } from "./furniture3d";

/** A garden figure of Totoro, 230 wide × 330 high (mm), standing `up` off the floor and facing +y, made of soft rounded shapes. */
export function totoroParts(up: number): Part[] {
  const FUR = "#7b8086", CREAM = "#e9e0c8", DARK = "#26282b", K = 1.1, out: Part[] = [];
  /** An egg shape by its middle and size, before scaling. */
  const ball = (x: number, y: number, z: number, w: number, d: number, h: number, color: string, more: Partial<Part> = {}) =>
    out.push({ x0: (x - w / 2) * K, x1: (x + w / 2) * K, y0: (y - d / 2) * K, y1: (y + d / 2) * K, z0: up + (z - h / 2) * K, z1: up + (z + h / 2) * K, color, shape: "ball", rough: 0.85, glow: 0.12, ...more });
  const line = (path: [number, number, number][], r: number, color: string) => {
    const p = path.map(([x, y, z]): [number, number, number] => [x * K, y * K, up + z * K]), [xs, ys, zs] = [0, 1, 2].map((k) => p.map((q) => q[k]));
    out.push({ x0: Math.min(...xs) - r, x1: Math.max(...xs) + r, y0: Math.min(...ys) - r, y1: Math.max(...ys) + r, z0: Math.min(...zs) - r, z1: Math.max(...zs) + r, color, shape: "tube", path: p, r });
  };
  // How far forward the head and the belly come at a point on them.
  const head = (x: number, z: number) => 66 * Math.sqrt(Math.max(0, 1 - (x / 77) ** 2 - ((z - 180) / 80) ** 2));
  const belly = (x: number, z: number) => 14 + 74 * Math.sqrt(Math.max(0, 1 - (x / 74) ** 2 - ((z - 88) / 72) ** 2));

  ball(0, 0, 98, 192, 162, 196, FUR); ball(0, 0, 180, 154, 132, 160, FUR); ball(0, 14, 88, 148, 148, 144, CREAM); ball(0, -78, 42, 74, 60, 66, FUR);
  for (const s of [-1, 1]) {
    ball(s * 40, 0, 252, 13, 13, 24, FUR); ball(s * 41, 0, 275, 27, 18, 50, FUR);                       // ears
    ball(s * 92, 14, 112, 38, 52, 112, FUR);                                                            // arms
    ball(s * 46, 62, 12, 64, 66, 24, "#8d8f8c"); for (const t of [-1, 0, 1]) ball(s * 46 + t * 17, 94, 9, 7, 14, 7, DARK); // feet
    ball(s * 38, head(38, 212) - 1, 212, 24, 10, 24, "#fbfbf7"); ball(s * 37, head(37, 212) + 4, 212, 10, 5, 10, DARK);    // eyes
    for (const t of [-1, 0, 1]) line([[s * 44, head(44, 190) - 1, 190 + t * 5], [s * 76, 54, 190 + t * 11], [s * 104, 48, 188 + t * 17]], 1.1, DARK); // whiskers
  }
  ball(0, head(0, 203) + 1, 203, 26, 10, 11, DARK);
  line([-32, -16, 0, 16, 32].map((x) => [x, head(x, 180 + x * x * 0.009) + 0.5, 180 + x * x * 0.009]), 1.4, DARK);
  // The arrowheads on his belly: three over four.
  for (const [n, z] of [[3, 128], [4, 106]]) for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 29;
    line([[x - 9, belly(x - 9, z - 6) + 0.5, z - 6], [x, belly(x, z + 3) + 0.5, z + 3], [x + 9, belly(x + 9, z - 6) + 0.5, z - 6]], 2.6, FUR);
  }
  // A leaf for a hat.
  ball(0, 4, 262, 62, 44, 7, "#6f9a4b"); line([[0, 4, 262], [3, 2, 276], [9, 0, 286]], 1.6, "#55783a");
  return out;
}
