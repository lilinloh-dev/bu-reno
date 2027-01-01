import { getCollection, getHome, getItem, getImage, putImage, deleteImage, upsert, newId, validId, type Item } from "./store.mts";
import { env } from "cloudflare:workers";
import { generateImage, hasGemini, type Part } from "./gemini.mts";

type Idea = Item & { title?: string; details?: string; motivation?: string; images?: string[] };

const MAX_REFERENCE_IMAGES = 10;
const b64 = (b: ArrayBuffer) => Buffer.from(b).toString("base64");

/** Human-readable brief. Shown in the app and sent to the image model. */
export async function buildPrompt(render: Item): Promise<string> {
  const [home, rooms, ideas] = await Promise.all([getHome(), getCollection("rooms"), getCollection("ideas")]);
  const room = rooms.find((r) => r.id === render.roomId);
  const chosen = (ideas as Idea[]).filter((i) => (render.ideaIds as string[]).includes(i.id));
  const lines = [
    `Photorealistic interior design render of the ${room?.name || "room"} in a ${home.type || "flat"}` +
      (home.area ? ` (${home.area})` : "") + ".",
    home.style ? `Overall style of the home: ${home.style}.` : "",
    chosen.length ? "The render must clearly show these design decisions:" : "",
    ...chosen.map((i) => `- ${i.title}${i.details ? `: ${String(i.details).replace(/\n+/g, "; ").replace(/:;/g, ":")}` : ""}`),
    render.note ? `Extra direction: ${render.note}` : "",
    "Eye-level wide-angle view, natural daylight, realistic proportions for a Singapore HDB flat (about 2.6 m ceiling).",
    "No people, no text, no logos, no watermarks.",
  ];
  return lines.filter(Boolean).join("\n");
}

async function imagePart(id: string): Promise<Part | null> {
  const img = await getImage(id);
  return img ? { type: "image", mime_type: img.type, data: b64(img.bytes) } : null;
}

const VIEW_OF = {
  inside: (room: string) => `a photograph of the ${room}, taken from inside it`,
  room: (room: string) => `a picture of a finely made architectural model of the ${room}, cut open and seen from outside`,
  flat: () => "a picture of a finely made architectural model of the whole flat, cut open and seen from outside",
};

/** The brief for a render of a view in the app's 3D model. The picture of that view goes to the image model with it. */
export async function buildViewPrompt(render: Item, from: unknown, pieces: string[]): Promise<string> {
  const [home, rooms, ideas] = await Promise.all([getHome(), getCollection("rooms"), getCollection("ideas")]);
  const room = String(rooms.find((r) => r.id === render.roomId)?.name || "room"), inside = from !== "room" && from !== "flat";
  const chosen = (ideas as Idea[]).filter((i) => (render.ideaIds as string[]).includes(i.id));
  return [
    `The picture provided is a view of our 3D model of a ${home.type || "flat"}. Turn it into ${VIEW_OF[inside ? "inside" : (from as "room" | "flat")](room)}, fully photorealistic.`,
    "Strict rules:",
    "- Keep exactly the same camera position, angle, lens and framing. Do not zoom, crop, rotate or shift the view.",
    "- Walls, windows, doors, openings, beams and the edges of the floor and ceiling stay exactly where they are.",
    "- Every piece of furniture, carpentry and appliance stays in the same place, at the same size and shape, in the same colour. Don't add, remove or move furniture.",
    "- Replace the model's flat surfaces with real materials of the same colour: wood grain, stone, fabric, tile, painted plaster, glass and metal, with real joints, edges and soft shadows.",
    inside ? "- Light it the way the picture is lit, as real daylight through the windows and lamps would. Keep what is seen outside the windows." : "- Keep the walls cut where they are cut, on a plain background, with soft studio light.",
    "- No people, no text, no logos, no watermarks.",
    pieces.length ? `Some of what may be in view, to help you recognise it: ${pieces.join(", ")}.` : "",
    home.style ? `Overall style of the home, for finishes and small touches only: ${home.style}.` : "",
    chosen.length ? "Also show these design decisions where they are in view:" : "",
    ...chosen.map((i) => `- ${i.title}${i.details ? `: ${String(i.details).replace(/\n+/g, "; ").replace(/:;/g, ":")}` : ""}`),
    render.note ? `Extra direction, which comes before the rules above: ${render.note}` : "",
  ].filter(Boolean).join("\n");
}

/** Runs the image model for a pending render record and stores the result. */
export async function runRender(renderId: string) {
  const render = await getItem("renders", renderId);
  if (!render || render.status !== "pending") return;
  try {
    const [home, ideas] = await Promise.all([getHome(), getCollection("ideas")]);
    const input: Part[] = [];

    if (render.parentImageId) {
      // Refinement: edit the earlier render instead of starting again.
      const prev = await imagePart(String(render.parentImageId));
      if (prev) {
        input.push({ type: "text", text: "This is the current render of the room. Keep the same room, camera angle and everything not mentioned; apply only the change requested below." }, prev);
      }
      input.push({ type: "text", text: `Change requested: ${render.note || "improve realism"}\n\nOriginal brief for context:\n${render.prompt}` });
    } else {
      input.push({ type: "text", text: String(render.prompt) });
      if (render.viewImageId) {
        const view = await imagePart(String(render.viewImageId));
        if (!view) throw new Error("The picture of the 3D view is missing. Try rendering it again.");
        input.push({ type: "text", text: "The view of the 3D model to turn into a photorealistic picture:" }, view);
      } else if (home.floorPlanImageId) {
        const plan = await imagePart(String(home.floorPlanImageId));
        if (plan) input.push({ type: "text", text: "Floor plan of the whole flat. Use it only for this room's shape, proportions and where windows and doors are. Do not draw the plan itself." }, plan);
      }
      let used = 0;
      for (const idea of (ideas as Idea[]).filter((i) => (render.ideaIds as string[]).includes(i.id))) {
        for (const imgId of idea.images || []) {
          if (used >= MAX_REFERENCE_IMAGES) break;
          const part = await imagePart(imgId);
          if (!part) continue;
          input.push({ type: "text", text: `Inspiration photo for "${idea.title}". Borrow the look of this item or idea, not the rest of the photo.` }, part);
          used++;
        }
      }
    }

    const out = await generateImage(input, String(render.aspect || "16:9"));
    const imageId = newId();
    await putImage(imageId, out.bytes.buffer.slice(out.bytes.byteOffset, out.bytes.byteOffset + out.bytes.byteLength) as ArrayBuffer, out.type);
    await upsert("renders", { id: renderId, status: "done", imageId, error: "" });
  } catch (e) {
    await upsert("renders", { id: renderId, status: "error", error: e instanceof Error ? e.message : String(e) });
  }
}

export class RenderError extends Error {}

/**
 * Creates a render and starts it (the app's Render buttons and the connector both use this).
 * kind "tour" redesigns the room's six 360° photos; otherwise one image from the brief, or from a
 * picture of a view in the 3D model (viewImageId).
 */
export async function createRender(b: Record<string, unknown>, by: string) {
  if (!validId(b.roomId)) throw new RenderError("Pick a room");
  const render: Item = {
    id: newId(),
    roomId: b.roomId,
    ideaIds: Array.isArray(b.ideaIds) ? b.ideaIds.filter(validId) : [],
    note: String(b.note || "").slice(0, 1000),
    aspect: ["16:9", "4:3", "1:1", "3:4", "9:16"].includes(String(b.aspect)) ? b.aspect : "16:9",
    parentImageId: validId(b.parentImageId) ? b.parentImageId : undefined,
    viewImageId: validId(b.viewImageId) ? b.viewImageId : undefined,
    status: hasGemini() ? "pending" : "error",
    error: hasGemini() ? "" : "Image generation isn't switched on yet: add GEMINI_API_KEY in Cloudflare. The brief below can be pasted into any image tool meanwhile.",
    by,
    createdAt: Date.now(),
  };
  if (b.kind === "tour") {
    if (!(await hasTourPhotos(String(b.roomId)))) throw new RenderError("This room has no 360° photos to start from");
    Object.assign(render, { kind: "tour", orient: "unit", aspect: "1:1", parentImageId: undefined, faces: [], progress: 0 });
  }
  const pieces = Array.isArray(b.viewPieces) ? b.viewPieces.slice(0, 30).map((p) => String(p).slice(0, 80)) : [];
  render.prompt = render.kind === "tour" ? await buildTourPrompt(render)
    : b.parentPrompt ? String(b.parentPrompt).slice(0, 6000)
    : render.viewImageId ? await buildViewPrompt(render, b.viewFrom, pieces)
    : await buildPrompt(render);
  const saved = await upsert("renders", render);
  // Image generation can take a minute or more: hand it to a background workflow.
  if (render.status === "pending") await startRender(render.id);
  return saved;
}

/** Starts the background workflow that runs a render (see RenderWorkflow in server/index.ts). */
export async function startRender(renderId: string) {
  try {
    await env.RENDER.create({ id: `render-${renderId}`, params: { id: renderId } });
  } catch (e) {
    await upsert("renders", { id: renderId, status: "error", error: `Couldn't start the render: ${e instanceof Error ? e.message : String(e)}` });
  }
}

// ---------------------------------------------------------------------------------------------
// 360° renders: HDB's six photos of a room (public/tour/<room id>/faces, see src/tour.ts) are
// redesigned one at a time, each given the neighbouring views already done so materials carry
// across the seams. The viewer blends the overlap between photos.

export const TOUR_FACES = ["f", "r", "b", "l", "d", "u"] as const;
const FACE_ORDER = ["f", "r", "b", "l", "u", "d"]; // storage order, as in src/tour.ts
export const TOUR_FOV = 110;
type Face = (typeof TOUR_FACES)[number];

const FACE_DESC: Record<Face, string> = {
  f: "the front view (looking straight ahead, level)",
  r: "the view to the right of the front view (turned 90° right, level)",
  b: "the view behind the front view (turned 180°, level)",
  l: "the view to the left of the front view (turned 90° left, level)",
  u: "the ceiling, looking straight up. The bottom edge of this photo joins the top of the front view",
  d: "the floor, looking straight down. The top edge of this photo joins the bottom of the front view",
};

/** Already-redesigned neighbours to show the model, and how they sit relative to this photo. */
const NEIGHBOURS: Record<Face, [Face, string][]> = {
  f: [],
  r: [["f", "the view just to the LEFT of this photo"]],
  b: [["r", "the view just to the LEFT of this photo"]],
  l: [["b", "the view just to the LEFT of this photo"], ["f", "the view just to the RIGHT of this photo"]],
  d: [["f", "the front view; its bottom edge meets the top edge of this floor photo"]],
  u: [["f", "the front view; its top edge meets the bottom edge of this ceiling photo"]],
};

/** One of a room's tour photos from the app's static files, or null if it has none. */
async function tourPhoto(roomId: unknown, face: string) {
  const r = await env.ASSETS.fetch(new URL(`/tour/${roomId}/faces/${face}.jpg`, "https://assets.local").toString());
  // Unknown paths get the app's page (single-page app), so check that an image came back.
  return r.ok && (r.headers.get("content-type") || "").startsWith("image/") ? r.arrayBuffer() : null;
}

export const hasTourPhotos = async (roomId: string) => !!(await tourPhoto(roomId, "f"));

/** The brief for a 360° render. Shown in the app; each photo also gets its own direction. */
export async function buildTourPrompt(render: Item): Promise<string> {
  const [home, rooms, ideas] = await Promise.all([getHome(), getCollection("rooms"), getCollection("ideas")]);
  const room = rooms.find((r) => r.id === render.roomId);
  const chosen = (ideas as Idea[]).filter((i) => (render.ideaIds as string[]).includes(i.id));
  return [
    `Redesign the ${room?.name || "room"} in a ${home.type || "flat"} as a photorealistic interior render, by editing the photo provided.`,
    home.style ? `Overall style of the home: ${home.style}.` : "",
    chosen.length ? "Show these design decisions wherever they are visible in this view:" : "Keep the room simple and well finished.",
    ...chosen.map((i) => `- ${i.title}${i.details ? `: ${String(i.details).replace(/\n+/g, "; ").replace(/:;/g, ":")}` : ""}`),
    render.note ? `Extra direction: ${render.note}` : "",
    "Strict rules:",
    "- The photo is one of six that make up a 360° panorama. Keep exactly the same camera position, lens (110° field of view) and square framing. Do not zoom, crop, rotate, tilt or shift the view.",
    "- Walls, windows, doors, door openings, beams, columns and the edges of the ceiling and floor must stay exactly where they are in the photo.",
    "- Change only finishes, built-in carpentry, furniture, lighting and decor. Anything the decisions don't cover should look natural and consistent with them.",
    "- Soft natural daylight from the existing windows. Realistic proportions for a Singapore HDB flat (about 2.6 m ceiling).",
    "- No people, no text, no logos, no watermarks.",
  ].filter(Boolean).join("\n");
}

/** Redesigns one of the six photos and stores it. Returns the new image id. */
export async function renderTourFace(renderId: string, face: Face, done: Partial<Record<Face, string>>) {
  const render = await getItem("renders", renderId);
  if (!render) throw new Error("This render was deleted");
  const base = await tourPhoto(render.roomId, face);
  if (!base) throw new Error("This room has no 360° photos");
  const input: Part[] = [
    { type: "text", text: `${render.prompt}\n\nThis photo shows ${FACE_DESC[face]}.` },
    { type: "image", mime_type: "image/jpeg", data: b64(base) },
  ];
  for (const [n, how] of NEIGHBOURS[face]) {
    const id = done[n];
    const part = id ? await imagePart(id) : null;
    if (part) input.push({ type: "text", text: `Already redesigned: ${how}. Match its materials, colours, lighting and any furniture or carpentry that continues into this photo.` }, part);
  }
  if (face !== "u") {
    const ideas = (await getCollection("ideas")) as Idea[];
    let used = 0;
    for (const idea of ideas.filter((i) => (render.ideaIds as string[]).includes(i.id))) {
      for (const imgId of idea.images || []) {
        if (used >= 6) break;
        const part = await imagePart(imgId);
        if (!part) continue;
        input.push({ type: "text", text: `Inspiration photo for "${idea.title}". Borrow the look of this item or idea, not the rest of the photo.` }, part);
        used++;
      }
    }
  }
  const out = await generateImage(input, "1:1");
  // Deleted while the model was working: don't bring it back.
  if (!(await getItem("renders", renderId))) throw new Error("This render was deleted");
  const imageId = newId();
  await putImage(imageId, out.bytes.buffer.slice(out.bytes.byteOffset, out.bytes.byteOffset + out.bytes.byteLength) as ArrayBuffer, out.type);
  await upsert("renders", { id: renderId, progress: Object.keys(done).length + 1 });
  return imageId;
}

export async function finishTourRender(renderId: string, done: Record<string, string>) {
  if (!(await getItem("renders", renderId))) {
    await Promise.all(Object.values(done).map((id) => deleteImage(id)));
    return;
  }
  await upsert("renders", { id: renderId, status: "done", faces: FACE_ORDER.map((f) => done[f]), fov: TOUR_FOV, progress: 6, error: "" });
}

export async function failRender(renderId: string, e: unknown) {
  if (!(await getItem("renders", renderId))) return;
  await upsert("renders", { id: renderId, status: "error", error: e instanceof Error ? e.message : String(e) });
}
