/**
 * Photos of each room from HDB's virtual tour of the Parc Meadow @ Tengah 5-room show flat.
 * The files live in public/tour/<room id>/ and ship with the app as static files.
 */
export const TOUR_SOURCE = "https://assets.hdb.gov.sg/community/parcmeadow_tengah/virtual_tour/3660/index.htm?xmlr=1";

const ROOMS = new Set([
  "r_entrance", "r_living_dining", "r_kitchen", "r_service_yard", "r_corridor",
  "r_bedroom_2", "r_bedroom_3", "r_common_bathroom", "r_master_bedroom", "r_master_bathroom",
]);

const VIEWS = [["1-front", "Front"], ["2-right", "Right"], ["3-back", "Back"], ["4-left", "Left"]] as const;

export type TourView = { label: string; src: string; thumb: string };

export function tourFor(roomId: string): { views: TourView[]; pano: string; panoFull: string } | null {
  if (!ROOMS.has(roomId)) return null;
  const base = `/tour/${roomId}`;
  return {
    views: VIEWS.map(([f, label]) => ({ label, src: `${base}/${f}.jpg`, thumb: `${base}/thumbs/${f}.jpg` })),
    pano: `${base}/360-small.jpg`,
    panoFull: `${base}/360.jpg`,
  };
}
