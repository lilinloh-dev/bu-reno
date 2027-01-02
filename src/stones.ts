import * as THREE from "three";

/**
 * Sintered stone for the kitchen top, from suppliers in Singapore, to try on in the 3D view (Home.worktop).
 * Names, codes and finishes are from the suppliers' own pages, read on 28 Dec 2026. Their slab pictures are loaded
 * from their sites, not copied here; `hex` is the slab's average colour, shown until its picture loads (or if it can't).
 */
export type StoneTone = "White" | "Cream" | "Grey" | "Dark";
export const STONE_TONES: StoneTone[] = ["White", "Cream", "Grey", "Dark"];
export type Stone = {
  id: string; name: string; brand: string; supplier: string; tone: StoneTone; hex: string; finish: string; look: string; page: string; price?: string; rough: number;
  /** The slab's picture, a small one for the swatch, the size it shows (mm) and how much of it, from the top, to use. */
  slab?: { url: string; small: string; w: number; h: number; use?: number };
};

const dekton = (name: string, code: string, tone: StoneTone, hex: string, finish: "Matte" | "Velvet", look: string): Stone => {
  const at = (what: string) => `https://assetstools.cosentino.com/api/v1/bynder/color/${code}/tablahd/${code}-fullslab.jpg?${what}&fm=jpg`;
  return { id: `dekton-${name.toLowerCase()}`, name, brand: "Dekton", supplier: "Cosentino", tone, hex, finish, look, rough: finish === "Matte" ? 0.55 : 0.4,
    page: `https://www.cosentino.com/en-sg/colors/dekton/${name.toLowerCase()}/`, slab: { url: at("w=1536&q=75"), small: at("w=240&h=160&fit=crop&q=60"), w: 3200, h: 1440 } };
};
/** The slab's own size isn't given with Mysa's square pictures: taken as the full 1600 mm width of a slab. */
const mysa = (code: number, name: string, picture: string, tone: StoneTone, hex: string, finish: string, look: string): Stone => {
  const badge = picture.startsWith("Thumbnail"), up = `https://aurastone.com.sg/wp-content/uploads/${picture}`;
  return { id: `mysa-${code}`, name: `${code} ${name}`, brand: "Mysa", supplier: "Aurastone", tone, hex, finish, look, rough: finish === "Polished" ? 0.12 : 0.45,
    page: `https://aurastone.com.sg/product/${name.toLowerCase().replace(/ /g, "-")}/`,
    slab: { url: `${up}${badge ? "-1024x1024" : ""}.jpg`, small: `${up}-300x300.jpg`, w: 1600, h: 1600, use: badge ? 0.75 : undefined } };
};
/** On Hafary's page for these colours (28 Dec 2026). */
const HAFARY_FROM = "from S$170 per foot run";
/** Plain through the whole slab, so its colour is enough. */
const lapitec = (name: string, finish: string, page: string, tone: StoneTone, hex: string, price?: string): Stone => ({
  id: `lapitec-${name.toLowerCase().replace(/ /g, "-")}`, name, brand: "Lapitec", supplier: "Hafary", tone, hex, finish, look: "One plain colour", rough: 0.5, price,
  page: `https://www.hafary.com.sg/collection/Countertop/Lapitec-${page}`,
});

export const STONES: Stone[] = [
  dekton("Keena", "WMK", "White", "#f1f0ed", "Matte", "Soft white, gentle golden veins"),
  dekton("Rem", "RKC", "White", "#edebe4", "Velvet", "Warm white, fine brown and grey veins"),
  dekton("Entzo", "EKC", "White", "#faf9f7", "Matte", "White, bold golden veins"),
  dekton("Marina", "RMR", "White", "#f0f0ef", "Velvet", "White, soft grey veins"),
  mysa(6353, "White Cascata", "1000x1000-22", "White", "#fcfcfb", "Suede", "White, warm grey veins"),
  mysa(6129, "Luce di Carrara", "1000x1000-19", "White", "#f2f2f2", "Suede", "White, grey veins"),
  mysa(6131, "Zar Mahal", "Thumbnail-13", "White", "#ebeae8", "Suede+", "Off-white, faint crossed veins"),
  lapitec("Bianco Assoluto", "Vesuvio", "Bianco-Assoluto-Vesuvio-2701?image=15634", "White", "#efefef", HAFARY_FROM),
  dekton("Nacre", "CKC", "Cream", "#ded3c0", "Velvet", "Warm cream, like limewash"),
  dekton("Marmorio", "RCK", "Cream", "#d0cabe", "Matte", "Light travertine stripes"),
  dekton("Danae", "KAC", "Cream", "#cfc1b5", "Matte", "Sandy beige, soft waves"),
  dekton("Aeris", "IKC", "Cream", "#dddbcf", "Matte", "Pale limestone, nearly plain"),
  dekton("Ava", "VTP", "Cream", "#ccc7b7", "Matte", "Cream with pebbly flecks"),
  mysa(6519, "Dune Travertino", "Thumbnail-09", "Cream", "#f3e9d8", "Suede+", "Creamy travertine"),
  mysa(6133, "Boccherini Onyx", "1000x1000-21", "Cream", "#ede9dd", "Polished", "Cream onyx, glossy"),
  lapitec("Bianco Crema", "Satin", "Bianco-Crema-Satin-2701?image=17792", "Cream", "#e5dbd9"),
  lapitec("Terra Avana", "Satin", "Terra-Avana-Satin-2701?image=15631", "Cream", "#9c8c7f", HAFARY_FROM),
  dekton("Albarium", "RLM", "Grey", "#d5d1c8", "Matte", "Off-white stucco"),
  dekton("Sandik", "MRL", "Grey", "#d7d8d4", "Velvet", "Pale, hints of grey"),
  dekton("Nebbia", "ECK", "Grey", "#cec8c2", "Matte", "Fine warm taupe grain"),
  dekton("Kreta", "KRE", "Grey", "#a9a5a1", "Matte", "Grey cement"),
  mysa(6517, "Shell Reef", "1000x1000-23", "Grey", "#cfcac3", "Suede", "Warm grey, shell-like patches"),
  mysa(6858, "Tuscano Travertino", "Thumbnail-08", "Grey", "#c0b8b3", "Suede+", "Strong grey-brown bands"),
  mysa(6860, "Eden Montagna", "Thumbnail-10", "Grey", "#bebebe", "Suede+", "Mid grey, dark veins"),
  lapitec("Grigio Cemento", "Satin", "Grigio-Cemento-Satin-2701?image=15641", "Grey", "#999296", HAFARY_FROM),
  dekton("Laurent", "PTL", "Dark", "#2b2928", "Matte", "Near-black, gold veins"),
  dekton("Domoos", "OMD", "Dark", "#262626", "Matte", "Plain graphite black"),
  dekton("Grafite", "P5C", "Dark", "#6e6b69", "Matte", "Dark grey, cloudy flecks"),
  mysa(6982, "Nero Vulcanica", "1000x1000-28", "Dark", "#434343", "Graphite", "Plain charcoal"),
  lapitec("Nero Assoluto", "Velluto", "Nero-Assoluto-Velluto-2701?image=17790", "Dark", "#201f23"),
];
/** What Home.worktop holds for plain white instead of a stone. */
export const PLAIN = "plain";
/** The stone chosen, or the first until one is; none for plain white. */
export const stoneOf = (id?: string | null) => (id ? STONES.find((s) => s.id === id) : STONES[0]);
export const stoneName = (s: Stone) => `${s.brand} ${s.name}`;

const made = new Map<string, THREE.CanvasTexture>();
/** A stone's slab picture as a texture, plain in its own colour until the picture arrives. None for plain stones. */
export function stoneTexture(s: Stone): THREE.CanvasTexture | null {
  if (!s.slab) return null;
  const was = made.get(s.id);
  if (was) return was;
  const { url, w, h, use = 1 } = s.slab, c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = w > h ? 1536 : 1024; c.height = Math.round((c.width * h * use) / w);
  g.fillStyle = s.hex; g.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; // no seam where a slab's picture ends
  tex.anisotropy = 8;
  made.set(s.id, tex);
  const img = new Image();
  img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer";
  img.onload = () => { g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * use, 0, 0, c.width, c.height); tex.needsUpdate = true; };
  img.onerror = () => made.delete(s.id); // tries again next time
  img.src = url;
  return tex;
}

/** Lays the slab over a part at its real size, by its place on the plan (`x`, `y` in mm), so veins run on from one cabinet to the next and down the edges. */
export function slabUv(from: THREE.BufferGeometry, s: Stone, x: number, y: number, along: "x" | "y"): THREE.BufferGeometry {
  if (!s.slab) return from;
  const geo = from.index ? from.toNonIndexed() : from;
  if (geo !== from) from.dispose();
  const { w, h, use = 1 } = s.slab, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let a = pos.getX(i) * 1000 + x, b = pos.getZ(i) * 1000 + y;
    const up = pos.getY(i) * 1000;
    if (Math.abs(nor.getY(i)) < 0.5) { if (Math.abs(nor.getX(i)) > Math.abs(nor.getZ(i))) a += up; else b += up; }
    if (along === "y") [a, b] = [b, a];
    uv.setXY(i, a / w, -b / (h * use));
  }
  return geo;
}
