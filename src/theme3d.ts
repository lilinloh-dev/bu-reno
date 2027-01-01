import type { Part, Piece } from "./furniture3d";

/**
 * The 3D view's overall look (Home.look3d). The fit-out (src/fitout3d.ts) is drawn in the Japandi colours; the cream
 * look swaps them, by what each piece is. Only our own stand-ins change: real products, appliances, the Buy list and
 * library furniture, and what HDB fits (floors, window frames, the main door, folding bathroom doors) keep their own colours.
 */
export type Theme = { id: "cream" | "japandi"; name: string; zh?: string; about: string; wall: string; ceiling: string; /** Door frames. */ frame: string; swatch: string[] };
export const THEMES: Theme[] = [
  { id: "cream", name: "Cream style", zh: "奶油风", about: "Milky walls and cabinets, pale oak, soft fabrics, champagne metal", wall: "#faf4e9", ceiling: "#fdf9f1", frame: "#f3eadb", swatch: ["#faf4e9", "#f1e6d4", "#dcc19a", "#c9ab7c"] },
  { id: "japandi", name: "Japandi", about: "White walls, warm oak, oat linen, black metal", wall: "#f3f1ec", ceiling: "#fbfaf7", frame: "#8a5a33", swatch: ["#f3f1ec", "#d9cfbf", "#b98d5f", "#232224"] },
];
/** The look chosen, or the first until one is. */
export const themeOf = (id?: string | null) => THEMES.find((t) => t.id === id) ?? THEMES[0];

type Swap = Record<string, string>;
const OAK = "#b98d5f", OAK_DARK = "#8f6740", CREAM = "#e9e1d3", BLACK = "#232224";
const PALE_OAK = "#dcc19a", CHAMPAGNE = "#c9ab7c";
const SOFT: Swap = { "#d9cfbf": "#f7efe2", "#e6dccb": "#f9f2e6", "#b9ab93": "#e3cfae", "#a89f92": "#decdb2", "#c2a57a": "#f3e9d8" };
/** Cabinets go from oak to milky lacquer; their insides and the limewash follow. */
const JOINERY: Swap = { ...SOFT, [OAK]: "#f7f0e3", [OAK_DARK]: "#eee3d0", [CREAM]: "#fbf6ec", [BLACK]: CHAMPAGNE, "#bdb2a2": "#efe5d4", "#e6dfd3": "#faf4e9" };
const LOOSE: Swap = { ...SOFT, [OAK]: PALE_OAK, [OAK_DARK]: "#c9a878", [CREAM]: "#f7efe0" };
const METAL: Swap = { ...LOOSE, [BLACK]: CHAMPAGNE };

/** What changes on a piece, or nothing. */
function swapFor(p: Piece): Swap | null {
  switch (p.cat) {
    case "Carpentry": case "Kitchen": case "Bathroom": return JOINERY;
    case "Furniture": return /^Island stool/.test(p.label) ? METAL : /^Desk chair/.test(p.label) ? { "#4b4b4d": "#eee2cc" } : LOOSE;
    case "Curtains & rugs": return LOOSE;
    case "Ceiling & lights": return METAL;
    case "Doors & screens": return /screen/.test(p.label) ? METAL : { "#a87c52": "#f3eadb", [BLACK]: CHAMPAGNE };
    default: return null;
  }
}

/** A piece of the model in a look's colours; comparing it with `other`, its parts carry that look's colours too. */
export function dress(p: Piece, theme: Theme, other?: Theme): Piece {
  const swapIn = (t?: Theme) => (t?.id === "cream" ? swapFor(p) : null), swap = swapIn(theme), swapOther = other ? swapIn(other) : swap;
  // HDB's own main door and folding doors stay as they are.
  if ((!swap && !swapOther) || /^Main door$| bath door$/.test(p.label)) return p;
  return { ...p, parts: p.parts.map((b): Part => {
    const color = swap?.[b.color] ?? b.color, alt = swapOther?.[b.color] ?? b.color;
    return color === b.color && alt === color ? b : { ...b, color, ...(alt !== color && { alt }) };
  }) };
}
