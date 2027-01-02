/** Vinyl plank floors to try in the 3D view (Home.floor): living and dining, corridor and bedrooms. */
export type Floor = { id: string; name: string; about: string; hex: string; /** The joints between planks, and the grain. */ joint: string; grain: string; rough: number };
export const FLOORS: Floor[] = [
  { id: "oak", name: "Royal Oak", about: "HDB's own vinyl, from the sample board", hex: "#a87b4f", joint: "rgba(60,35,15,.35)", grain: "rgba(70,40,15,.12)", rough: 0.7 },
  { id: "white", name: "White vinyl", about: "Whitewashed wood planks. A sample colour, not a product yet", hex: "#eeeae2", joint: "rgba(120,108,92,.38)", grain: "rgba(130,115,95,.16)", rough: 0.6 },
];
/** The floor chosen, or HDB's until one is. */
export const floorOf = (id?: string | null) => FLOORS.find((f) => f.id === id) ?? FLOORS[0];
