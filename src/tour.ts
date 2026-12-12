/**
 * The 360° walk-through, built from HDB's virtual tour of the Parc Meadow @ Tengah 5-room show flat.
 *
 * Each room is six square photos (front, right, back, left, up, down) taken from one spot, each
 * covering FACE_FOV degrees, so neighbouring photos overlap and the viewer blends the seams.
 * HDB's photos live in public/tour/<room id>/faces/ and ship with the app; a 360° render stores six
 * edited photos in the same order. The four flat views in public/tour/<room id>/ are for the Rooms tab.
 * Directions are compass-style degrees: yaw 0 is the "front" photo, 90 is to its right; pitch 0 is level.
 *
 * HDB's show flat is the mirror image of our unit (Blk 328B #12-780), so the photos in public/tour
 * are HDB's mirrored left-right (and the right/left photos swapped), and the yaws below are HDB's
 * negated. 360° renders made before the flip (no `orient` on the render) are mirrored when shown.
 */
export const TOUR_SOURCE = "https://assets.hdb.gov.sg/community/parcmeadow_tengah/virtual_tour/3660/index.htm?xmlr=1";

export const FACES = ["f", "r", "b", "l", "u", "d"] as const;
export const FACE_FOV = 110;

export type TourLink = { to: string; yaw: number; pitch: number };

/** Where each room's tour starts looking, and the doorways to walk through (from HDB's tour). */
export const TOUR: Record<string, { start: number; links: TourLink[] }> = {
  r_entrance: { start: 136.74, links: [{ to: "r_living_dining", yaw: 129.32, pitch: -18.36 }] },
  r_living_dining: { start: 0, links: [{ to: "r_corridor", yaw: 95.33, pitch: -10.74 }, { to: "r_entrance", yaw: 168.58, pitch: -13.29 }, { to: "r_kitchen", yaw: 126.71, pitch: -11.25 }] },
  r_kitchen: { start: 0, links: [{ to: "r_service_yard", yaw: -120.75, pitch: -13.98 }, { to: "r_living_dining", yaw: 122.12, pitch: -14.95 }] },
  r_service_yard: { start: 0, links: [{ to: "r_kitchen", yaw: 109.2, pitch: -13.51 }] },
  r_corridor: { start: 0, links: [{ to: "r_living_dining", yaw: 162.23, pitch: -12.19 }, { to: "r_master_bedroom", yaw: -22.31, pitch: -15.45 }, { to: "r_bedroom_3", yaw: -78.76, pitch: -18.67 }, { to: "r_bedroom_2", yaw: -149, pitch: -18.15 }, { to: "r_common_bathroom", yaw: 23.82, pitch: -18.54 }] },
  r_bedroom_2: { start: 0, links: [{ to: "r_corridor", yaw: 132.53, pitch: -16.54 }] },
  r_bedroom_3: { start: 0, links: [{ to: "r_corridor", yaw: 166.92, pitch: -15.97 }] },
  r_master_bedroom: { start: 0, links: [{ to: "r_master_bathroom", yaw: -149.46, pitch: -11.65 }, { to: "r_corridor", yaw: -131.59, pitch: -13.33 }] },
  r_master_bathroom: { start: 0, links: [{ to: "r_master_bedroom", yaw: -139.91, pitch: -19.18 }] },
  r_common_bathroom: { start: 0, links: [{ to: "r_corridor", yaw: 166.32, pitch: -21.32 }] },
};

/** True for a 360° render made from HDB's photos before they were mirrored to match our unit. */
export const needsMirror = (r: { kind?: string; orient?: string }) => r.kind === "tour" && r.orient !== "unit";

export const TOUR_ROOMS = Object.keys(TOUR);
export const hasTour = (roomId: string) => roomId in TOUR;

/** HDB's six photos of a room, as handed over. */
export const baseFaces = (roomId: string) => FACES.map((f) => `/tour/${roomId}/faces/${f}.jpg`);

/** Direction to face on arriving in `to` from `from`: away from the doorway just walked through. */
export function arrivalYaw(from: string, to: string) {
  const back = TOUR[to]?.links.find((l) => l.to === from);
  return back ? back.yaw + 180 : TOUR[to]?.start ?? 0;
}

const VIEWS = [["1-front", "Front"], ["2-right", "Right"], ["3-back", "Back"], ["4-left", "Left"]] as const;
export type TourView = { label: string; src: string; thumb: string };

/** The four flat views shown on the Rooms tab. */
export function tourViews(roomId: string): TourView[] {
  if (!hasTour(roomId)) return [];
  return VIEWS.map(([f, label]) => ({ label, src: `/tour/${roomId}/${f}.jpg`, thumb: `/tour/${roomId}/thumbs/${f}.jpg` }));
}
