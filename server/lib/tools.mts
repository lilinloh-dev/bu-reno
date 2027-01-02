import { pinKey, validPin } from "../../src/place.ts";
import { questionsFor, renamed } from "../../src/checklist.ts";
import { choiceOf, choicesFor, pointsOf, verdicts } from "../../src/choices.ts";
import { idQuestions } from "../../src/idquestions.ts";
import { BRIEF_KINDS } from "../../src/brief.ts";
import type { BriefFact, BriefItem, BriefKind } from "../../src/types.ts";
import { cleanPalette } from "../../src/board.ts";
import { wisprPdfHas, type Doc } from "../../src/types.ts";
import * as db from "./store.mts";
import { addToInbox, storeRemoteImage } from "./inbox.mts";
import { createRender, RenderError } from "./render.mts";
import { UPLOAD_TARGETS, uploadLink, type UploadTarget } from "./upload.mts";

/** The Claude connector's tools: the same data and rules as the web app. */

type Args = Record<string, unknown>;
type Who = { name: string; email: string; origin?: string };
type Schema = Record<string, unknown>;
export type Tool = { name: string; title: string; description: string; inputSchema: Schema; annotations?: Record<string, boolean>; run: (a: Args, who: Who) => Promise<unknown> };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
const str = (description: string) => ({ type: "string", description });
const date = (description: string) => ({ type: "string", description: `${description} (YYYY-MM-DD)`, pattern: "^\\d{4}-\\d{2}-\\d{2}$" });
const num = (description: string) => ({ type: "number", minimum: 0, description });
const bool = (description: string) => ({ type: "boolean", description });
const oneOf = (values: readonly string[], description: string) => ({ type: "string", enum: values, description });
const obj = (properties: Schema, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });

export const CATEGORIES = ["Contractor / ID", "Carpentry", "Electrical", "Plumbing", "Flooring & tiles", "Painting", "Aircon", "Appliances", "Furniture", "Lighting", "Smart home", "Fixtures & fittings", "Fees & permits", "Other"] as const;
const IDEA_STATUS = ["considering", "decided", "rejected"] as const;
const ID_STATUS = ["contacted", "meeting", "quoted", "shortlisted", "engaged", "dropped"] as const;
const ID_CHANNELS = ["WhatsApp", "Call", "Email", "Website form", "Instagram DM", "Showroom / walk-in", "Reno fair", "Referral intro"];
const ID_SOURCES = ["Qanvast", "Renopedia", "Instagram", "TikTok", "Google", "Friend / family referral", "Showroom", "Reno fair", "Facebook group", "Other"];
const LOG_KINDS = ["Message", "Call", "Meeting", "Site visit", "Quote", "Revised quote", "Follow-up", "Other"] as const;
/** Scorecard criteria, the same keys as ID_CRITERIA in src/types.ts. */
const ID_CRITERIA: Record<string, string> = {
  listening: "Listens to what we want (vs pushing their own style)",
  clarity: "Clear, straight answers (vs sales talk)",
  ideas: "Practical ideas for our layout (PPVC limits, storage)",
  quote: "Itemised, transparent quote with exclusions stated",
  references: "Past clients of this designer we can speak to",
  management: "Manages the site personally (visits, updates, defects)",
  rapport: "Easy to work with for months",
};
/** What we need from an ID, the same keys as ID_REQUIREMENTS in src/types.ts. */
const ID_REQUIREMENTS: Record<string, string> = {
  spacePlan: "2D space planning (AutoCAD)",
  projectMgmt: "Project management",
  detailDrawing: "Detail drawings",
  model3d: "3D modelling",
  renoFlow: "Explains the reno flow",
  schedule: "Provides a project schedule",
  materials: "Explains materials",
  location: "Location & facilities",
  professional: "Professional & affordable",
};
const WORRY_STATUS = ["open", "sorted"] as const;
const PRODUCT_STATUS = ["considering", "decided", "ordered", "delivered", "dropped"] as const;
const PRODUCT_KINDS = ["Furniture", "Appliance", "Lighting", "Electronics", "Soft furnishing", "Decor", "Other"] as const;
const FINDABLE = ["ideas", "worries", "todos", "expenses", "designers", "contacts", "inbox", "rooms", "products", "checklist"] as const;
const CHECK_STATE = ["open", "yes", "no"] as const;

class UserError extends Error {}
export const isUserError = (e: unknown): e is Error => e instanceof UserError;
const need = (ok: unknown, msg: string) => { if (!ok) throw new UserError(msg); };

/** Copy only the listed fields that were actually sent; "" clears a text field. */
function pick(a: Args, keys: string[]) {
  const out: Args = {};
  for (const k of keys) if (a[k] !== undefined && a[k] !== null) out[k] = typeof a[k] === "string" ? (a[k] as string).trim() : a[k];
  return out;
}

async function roomIdFor(room: unknown, optional = false): Promise<string | undefined> {
  const name = String(room ?? "").trim();
  if (!name || (optional && /^whole home$/i.test(name))) return optional ? undefined : (need(false, "Say which room"), undefined);
  const rooms = await db.getCollection("rooms");
  const hit = rooms.find((r) => r.id === name) || rooms.find((r) => String(r.name).toLowerCase() === name.toLowerCase());
  need(hit, `No room called "${name}". Rooms: ${rooms.map((r) => r.name).join(", ") || "none yet (add one with save_room)"}.`);
  return hit!.id;
}

/** Create (no id) or update (id) an item, merging only the fields given. */
async function upsert(col: db.Collection, id: unknown, fields: Args, create: () => Args | Promise<Args>) {
  if (id) {
    need(db.validId(id), "That id doesn't look right");
    const existing = await db.getItem(col, id as string);
    need(existing, `No ${col.replace(/s$/, "")} with id ${id}. Use find to look it up.`);
    return db.upsert(col, { ...fields, id: id as string });
  }
  return db.upsert(col, { id: db.newId(), ...(await create()), ...fields, createdAt: Date.now() });
}

async function roomNames() {
  return new Map((await db.getCollection("rooms")).map((r) => [r.id, String(r.name)]));
}

/** What Claude sees of an item: room names instead of ids, photo counts instead of image ids. */
function present(col: string, item: db.Item, rooms: Map<string, string>, transcripts = false) {
  const { updatedAt, images, quoteImages, photos, floorPlan, wisprPdfs, ...rest } = item as Args & { id: string };
  const out: Args = { ...rest };
  if (col === "designers") {
    const notes = (item.wisprNotes as Args[] | undefined) || [];
    const pdfs = (wisprPdfs as Doc[] | undefined) || [];
    if (pdfs.length) out.wisprPdfs = pdfs.map((p) => p.title);
    out.floorPlanPhotos = Array.isArray(floorPlan) ? floorPlan.length : 0;
    out.checklist = { wisprSummary: notes.some((n) => String(n.summary || "").trim()) || pdfs.some((p) => wisprPdfHas("summary", p.title)), wisprTranscript: notes.some((n) => String(n.transcript || "").trim()) || pdfs.some((p) => wisprPdfHas("transcript", p.title)), floorPlan: Array.isArray(floorPlan) && floorPlan.length > 0 };
  }
  // Transcripts are long: a word count unless asked for in full.
  if (Array.isArray(out.wisprNotes) && !transcripts) out.wisprNotes = (out.wisprNotes as Args[]).map(({ transcript, ...n }) => (transcript ? { ...n, transcriptWords: String(transcript).split(/\s+/).length } : n));
  if (Array.isArray(photos)) out.meetingPhotos = photos.length;
  if (Array.isArray(images)) out.photos = images.length;
  if (Array.isArray(quoteImages)) out.quotePhotos = quoteImages.length;
  if (col === "checklist") {
    const names = new Map(((item.options as Args[] | undefined) || []).map((o) => [o.id, o.name]));
    const questions = questionsFor(item as never) as Args[];
    if (questions.length) {
      out.questions = questions.map(({ id, leanId, pick: _pick, ...q }) => {
        const full = { id, leanId, pick: _pick, ...q } as never, choices = choicesFor(full).map((x) => x.label), chosen = choiceOf(full)?.label;
        const points = pointsOf(full, ((item.options as never) || [])).filter((x) => x.n > 0).map((x) => x.option.name);
        return { ...q, ...(choices.length && { choices }), ...(chosen && { choice: chosen }), ...(names.has(leanId) ? { pointsTo: names.get(leanId) } : points.length && { pointsTo: points.join(", ") }) };
      });
      const found = verdicts({ ...item, options: item.options || [] } as never);
      if (found.length) out.answersPointTo = found.map((v) => ({ ...(v.about && { about: v.about }), ranked: v.ranked.map((r) => `${r.option.name} (${r.score})`) }));
    }
  }
  if (typeof item.roomId === "string") { out.room = rooms.get(item.roomId) || "(deleted room)"; delete out.roomId; }
  if (Array.isArray(item.rooms)) out.rooms = (item.rooms as Args[]).map((x) => ({ room: x.roomId ? rooms.get(String(x.roomId)) || "(deleted room)" : "Whole home", qty: x.qty }));
  if ((col === "expenses" || col === "products") && !item.roomId) out.room = "Whole home";
  if (typeof item.createdAt === "number") out.createdAt = new Date(item.createdAt).toISOString().slice(0, 10);
  return out;
}

const ideaFields = {
  title: str("Short name of the idea, e.g. Hidden switches"),
  room: str("Room name, as listed by get_overview"),
  details: str("What it is, as up to 3 short \"- \" bullets (size, material, model, cost). No sources or background"),
  motivation: str("Why we want it, in one short line"),
  worries: str("What could go wrong and the fix, up to 3 short \"- \" bullets"),
  pending: str("Still to decide, up to 3 short \"- \" bullets"),
  status: oneOf(IDEA_STATUS, "considering (default), decided, or rejected (shown as Dropped)"),
  archived: bool("Archived: hidden from the room's ideas but kept. false brings it back"),
  sourceUrl: str("Link the idea came from"),
};
const worryFields = {
  room: str("Room name, as listed by get_overview"),
  part: str("Which part of the room it's about, e.g. Bed, Floor, Wardrobe, Window, Ceiling, Lighting. Reuse a part name the room already has where one fits (find with collection worries)"),
  worry: str("The worry, in the person's words, e.g. Kicked the bed frame leg while walking; a frame flush to the floor is hard to clean under"),
  answer: str("What we found out: answers, options and fixes, e.g. a summary of the advice from a Claude chat. Send the full text; it replaces what's there"),
  status: oneOf(WORRY_STATUS, "open (default) or sorted (we're happy with the answer)"),
  idea: str("Optional: id of the idea this worry is about (from find), to link them"),
  sourceUrl: str("Link to where the answer came from, e.g. the Claude chat or an article"),
};
const todoFields = {
  title: str("The to-do, short (a few words, e.g. \"Book defect inspection\"); details go in notes"),
  group: str("Section, e.g. Before key collection. Reuse an existing section where one fits"),
  done: bool("Ticked off"),
  start: date("Start date, for to-dos that take a while (shown as a bar from start to due on the timeline)"),
  due: date("Due date"),
  assignee: str("Who's doing it"),
  notes: str("Details: the steps, tips and why. Keep the title short; put the detail here (one step per line)"),
};
const expenseFields = {
  item: str("What it's for, e.g. Kitchen carpentry"),
  amount: num("Total cost in S$ (quoted or agreed price)"),
  paid: num("Paid so far in S$ (deposits and instalments)"),
  category: oneOf(CATEGORIES, "Category"),
  room: str('Room name, or "Whole home" (default)'),
  vendor: str("Vendor"),
  date: date("Date"),
  paidBy: str("Who paid"),
  notes: str("Notes"),
};
const contactFields = { name: str("Name"), role: str("Contractor, aircon, supplier…"), phone: str("Phone"), email: str("Email"), link: str("Website or Instagram"), notes: str("Notes") };
const designerFields = {
  firm: str("Firm name (or the designer's name if freelance)"),
  designer: str("Person we spoke to"),
  phone: str("Phone"), email: str("Email"), link: str("Website / Instagram / Qanvast page"),
  source: str(`Where we found them, e.g. ${ID_SOURCES.join(", ")}`),
  contactedOn: date("First contacted (defaults to today on a new ID)"),
  channel: str(`How we contacted them, e.g. ${ID_CHANNELS.join(", ")}`),
  status: oneOf(ID_STATUS, "contacted (default), meeting (meeting set), quoted (quote received), shortlisted, engaged, dropped"),
  meetingOn: date("Meeting or site visit"),
  siteVisit: bool("Site visit done"),
  quote: num("Quoted price in S$"),
  quoteOn: date("Quote date"),
  scope: str("What the quote covers and excludes"),
  timeline: str("e.g. 10–12 weeks, start Feb"),
  paymentTerms: str("e.g. 10/40/45/5"),
  warranty: str("e.g. 1 year workmanship"),
  caseTrust: bool("CaseTrust accredited"),
  hdbLicensed: bool("HDB-licensed renovator"),
  experience: str("Years, portfolio, similar projects"),
  rating: { type: "integer", minimum: 0, maximum: 5, description: "Our rating, 1–5 (0 clears it)" },
  confidence: { type: "integer", minimum: 0, maximum: 10, description: "How sure we are we'd go with this ID, out of 10 (0 clears it)" },
  offer: str("A promo or deal they offered, e.g. GST waived if we commit by end Jan; $500 booking fee offset against the contract"),
  offerBy: date("Date we must commit by to get the offer"),
  scores: obj(Object.fromEntries(Object.entries(ID_CRITERIA).map(([k, label]) => [k, { type: "integer", minimum: 0, maximum: 5, description: `${label}: 1–5 (0 clears it)` }]))),
  requirements: obj(Object.fromEntries(Object.entries(ID_REQUIREMENTS).map(([k, label]) => [k, bool(`${label}: true if they meet it, false unticks it`)]))),
  scoreNotes: str("Scorecard notes: what stood out in the meeting"),
  pros: str("Pros"), cons: str("Cons / red flags"), notes: str("Notes"),
  nextStep: str("Next step, e.g. Chase revised quote"),
  followUp: date("Follow up by"),
  nextAppt: { type: "string", description: "Our next appointment with them: YYYY-MM-DD, or YYYY-MM-DDTHH:mm with the time (Singapore time). Empty string clears it", pattern: "^(\\d{4}-\\d{2}-\\d{2}(T\\d{2}:\\d{2})?)?$" },
  nextApptWhat: str("What the next appointment is for, e.g. Showroom visit, layout review"),
  log: obj({ date: date("When (defaults to today)"), kind: oneOf(LOG_KINDS, "Type of contact"), note: str("What was discussed, promised or sent. Full meeting notes are fine: \"### Heading\" lines and \"- \" bullets are shown formatted") }, ["note"]),
  plan: {
    type: "array",
    description: "This ID's own timeline for our reno (shown as a Gantt chart on their card, separate from our to-dos): every step, in order. Replaces their whole timeline, so send all the steps; [] clears it.",
    items: obj({
      title: str("The step, short, e.g. Carpentry install"),
      phase: str("Phase it belongs to, e.g. Design & quote, Contract, Keys & defects, Permits, Renovation works, Handover"),
      start: date("Start date"),
      due: date("End date (same as start, or left out, for a one-day milestone)"),
      notes: str("Details, one per line"),
      done: bool("Done"),
    }, ["title"]),
  },
  wisprNote: obj({
    id: str("Id of an existing Wispr note of theirs to change (leave out to add one)"),
    date: date("When the meeting or call was (defaults to today)"),
    title: str("Short title, e.g. First meeting at showroom"),
    link: str("The Wispr Flow shared note link, e.g. https://notes.wisprflow.ai/shared/…"),
    summary: str("Wispr's summary of the meeting, as given (not shortened). \"### Heading\" lines and \"- \" bullets are shown formatted"),
    transcript: str("The full transcript, as given (not shortened)"),
  }),
  inboxPost: str("Id of an inbox post (find, collection inbox) whose photos to add to their meeting photos & sketches"),
  floorPlanPost: str("Id of an inbox post (find, collection inbox) whose photos are the floor plan we went through with them (e.g. marked up on the iPad), for their Floor plan discussed"),
};

const productFields = {
  name: str("What it is, e.g. Fridge, 3-seater sofa"),
  kind: oneOf(PRODUCT_KINDS, "Type (default Furniture)"),
  room: str('Room name, or "Whole home" (default)'),
  status: oneOf(PRODUCT_STATUS, "considering, decided (default for a new item), ordered, delivered, dropped"),
  necessity: oneOf(["need", "nice"], "need (a necessity) or nice (optional)"),
  brand: str("Brand"), model: str("Model name or number"),
  supplier: str("Shop or supplier, e.g. Courts, Gain City, IKEA"), link: str("Product page link"),
  priceLow: num("Lowest price seen, S$ each"), priceHigh: num("Highest price seen, S$ each"), price: num("Actual price we pay, S$ each"),
  qty: { type: "integer", minimum: 1, description: "How many (default 1), when it goes in one room" },
  rooms: {
    type: "array", description: "When it goes in more than one room: each room and how many there, e.g. 1 in Living, 1 in Bedroom. Replaces room and qty",
    items: obj({ room: str('Room name, or "Whole home"'), qty: { type: "integer", minimum: 1, description: "How many in this room" } }, ["room"]),
  },
  specs: str("Specs and features, one per line. Send the full list; it replaces what's there"),
  size: str("Dimensions, e.g. 220 × 95 × 85 cm"), colour: str("Colour / finish"), warranty: str("Warranty"),
  deliveryOn: date("Delivery date"), dislikes: str("What we don't like about it"), notes: str("Notes"),
  types: {
    type: "array",
    description: "Types of this item to choose between, each with pros and cons (max 3 bullets each, a few words, each starting with a category: Cost, Space, Performance, Upkeep, Install, Look or Other, e.g. \"Cost: Cheap\"). Send the full list; it replaces what's there",
    items: obj({ name: str("Type, e.g. Pedestal basin"), pros: { type: "array", items: { type: "string" }, maxItems: 3 }, cons: { type: "array", items: { type: "string" }, maxItems: 3 } }, ["name", "pros", "cons"]),
  },
  imageUrl: str("Optional: link to a public JPEG, PNG, WebP or GIF photo of it, to add to its photos"),
};

const withId = (fields: Schema, what: string) => ({ id: str(`Id of the ${what} to update. Leave out to add a new one.`), ...fields });

export const TOOLS: Tool[] = [
  {
    name: "get_overview",
    title: "Renovation overview",
    description: "Start here. Home details, budget and spending totals, rooms with idea counts, open and overdue to-dos, interior designers (IDs) with follow-ups due, the furniture & appliance buy list, unsorted inbox count and today's date in Singapore.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true },
    async run() {
      const s = (await db.getState()) as unknown as Record<string, db.Item[]> & { home: Args };
      const t = today();
      const { docs, docFolders, floorPlanImageId, updatedAt, ...home } = s.home as Args;
      const folderName = new Map((Array.isArray(docFolders) ? docFolders : []).map((f: Args) => [f.id, f.name]));
      const committed = s.expenses.reduce((n, e) => n + (Number(e.amount) || 0), 0);
      const paid = s.expenses.reduce((n, e) => n + (Number(e.paid) || 0), 0);
      const open = s.todos.filter((x) => !x.done);
      const usedUrls = new Set(s.ideas.map((i) => i.sourceUrl).filter(Boolean));
      const active = s.designers.filter((d) => !["dropped", "engaged"].includes(String(d.status)));
      return {
        today: t,
        home: { ...home, idQuestions: idQuestions(home).map(({ group, text }) => ({ group, text })), documents: Array.isArray(docs) ? docs.map((d: Args) => ({ title: d.title, folder: folderName.get(d.folderId) })) : [] },
        money: { budget: home.budget || null, committed, paid, owed: committed - paid, leftInBudget: home.budget ? Number(home.budget) - committed : null },
        rooms: [...s.rooms].sort((a, b) => Number(a.order) - Number(b.order)).map((r) => ({
          id: r.id, name: r.name,
          ideas: s.ideas.filter((i) => i.roomId === r.id && !i.archived).length,
          archivedIdeas: s.ideas.filter((i) => i.roomId === r.id && i.archived).length,
          decided: s.ideas.filter((i) => i.roomId === r.id && i.status === "decided").length,
          openWorries: s.worries.filter((w) => w.roomId === r.id && w.status !== "sorted").length,
          parts: [...new Set(s.worries.filter((w) => w.roomId === r.id).map((w) => String(w.part)))],
          checklist: (() => {
            const c = s.checklist.filter((x) => x.roomId === r.id);
            return { items: c.length, ticked: c.filter((x) => x.state === "yes").length, struckOut: c.filter((x) => x.state === "no").length };
          })(),
        })),
        todos: {
          open: open.length, done: s.todos.length - open.length,
          sections: [...new Set(s.todos.map((x) => String(x.group)))],
          overdue: open.filter((x) => x.due && String(x.due) < t).map((x) => ({ id: x.id, title: x.title, due: x.due })),
          nextDue: open.filter((x) => x.due && String(x.due) >= t).sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 8).map((x) => ({ id: x.id, title: x.title, due: x.due })),
        },
        designers: {
          total: s.designers.length,
          byStatus: Object.fromEntries(ID_STATUS.map((st) => [st, s.designers.filter((d) => d.status === st).length])),
          followUpsDue: active.filter((d) => d.followUp && String(d.followUp) <= t).map((d) => ({ id: d.id, firm: d.firm, followUp: d.followUp, nextStep: d.nextStep })),
          offers: active.filter((d) => d.offer).map((d) => ({ id: d.id, firm: d.firm, offer: d.offer, commitBy: d.offerBy })),
          howSure: active.filter((d) => Number(d.confidence) > 0).map((d) => ({ id: d.id, firm: d.firm, outOf10: d.confidence })),
          nextAppointments: active.filter((d) => d.nextAppt && String(d.nextAppt).slice(0, 10) >= t).sort((a, b) => String(a.nextAppt).localeCompare(String(b.nextAppt))).map((d) => ({ id: d.id, firm: d.firm, when: d.nextAppt, what: d.nextApptWhat })),
          quotes: s.designers.filter((d) => d.quote && d.status !== "dropped").map((d) => ({ id: d.id, firm: d.firm, quote: d.quote })).sort((a, b) => Number(a.quote) - Number(b.quote)),
        },
        buyList: (() => {
          const cost = (p: db.Item) => (Number(p.price ?? p.priceHigh ?? p.priceLow) || 0) * Math.max(1, Number(p.qty) || 1);
          const chosen = s.products.filter((p) => ["decided", "ordered", "delivered"].includes(String(p.status)));
          return {
            byStatus: Object.fromEntries(PRODUCT_STATUS.map((st) => [st, s.products.filter((p) => p.status === st).length])),
            decidedTotal: chosen.reduce((n, p) => n + cost(p), 0),
            necessitiesToDecide: s.products.filter((p) => p.status === "considering" && p.necessity === "need").map((p) => p.name),
          };
        })(),
        inbox: { unsorted: s.inbox.filter((i) => i.status === "new" && !usedUrls.has(i.url)).length },
        contacts: s.contacts.length,
      };
    },
  },
  {
    name: "find",
    title: "Find items",
    description: "List or search ideas, worries (per part of a room), to-dos, spending (expenses), interior designers (designers), contacts, inbox posts, rooms, the furniture & appliance buy list (products) or room checklists (checklist: decisions like Fan with their types). Returns ids to use with the save_* and delete tools.",
    inputSchema: obj({
      collection: oneOf(FINDABLE, "What to look in"),
      query: str("Words to match anywhere in the item (optional)"),
      room: str("Only this room (ideas, worries, expenses and products)"),
      status: str("Only this status. ideas: considering/decided/rejected. worries: open/sorted. todos: open/done. expenses: paid/unpaid. designers: contacted/meeting/quoted/shortlisted/engaged/dropped. inbox: new/converted/archived. products: considering/decided/ordered/delivered/dropped"),
      limit: { type: "integer", minimum: 1, maximum: 200, description: "Most items to return (default 50)" },
      transcripts: bool("designers: include the full Wispr transcripts (otherwise only their word counts)"),
    }, ["collection"]),
    annotations: { readOnlyHint: true },
    async run(a) {
      const col = String(a.collection) as db.Collection;
      need((FINDABLE as readonly string[]).includes(col), `collection must be one of ${FINDABLE.join(", ")}`);
      let items = await db.getCollection(col);
      const rooms = await roomNames();
      if (a.room) { const rid = await roomIdFor(a.room, col === "expenses" || col === "products"); items = items.filter((i) => (i.roomId || undefined) === rid || (Array.isArray(i.rooms) && (i.rooms as Args[]).some((x) => (x.roomId || undefined) === rid))); }
      const st = String(a.status || "").toLowerCase();
      if (st) items = items.filter((i) =>
        col === "todos" ? (st === "done") === !!i.done
        : col === "expenses" ? (st === "paid") === (Number(i.paid) >= Number(i.amount) && Number(i.amount) > 0)
        : String(i.status) === st);
      const q = String(a.query || "").toLowerCase().trim();
      if (q) items = items.filter((i) => JSON.stringify(present(col, i, rooms, true)).toLowerCase().includes(q));
      items.sort((x, y) => col === "todos" || col === "rooms" ? Number(x.order) - Number(y.order) : Number(y.createdAt || 0) - Number(x.createdAt || 0));
      const limit = Math.min(Number(a.limit) || 50, 200);
      return { total: items.length, showing: Math.min(limit, items.length), items: items.slice(0, limit).map((i) => present(col, i, rooms, !!a.transcripts)) };
    },
  },
  {
    name: "update_home",
    title: "Update home details",
    description: "Change the home's details. Only the fields you send change. pin is the home's spot on the map (Home tab and mood board): put it on the block, or the stack if known. facts and links replace the whole list, so read them with get_overview first and send the full list back.",
    inputSchema: obj({
      name: str("Name for the home"), address: str("Address"), type: str("Flat type, e.g. 4-room BTO"), area: str("Floor area"),
      style: str("Overall style"), notes: str("Notes"), budget: num("Total budget in S$"),
      northDeg: num("Where north points on the floor plan, degrees clockwise from the top of the plan (0 = up, 90 = right)"),
      pin: obj({ lat: { type: "number", description: "Latitude" }, lng: { type: "number", description: "Longitude" } }, ["lat", "lng"]),
      facts: { type: "array", description: "Key facts: sizes, key dates, specs", items: obj({ k: str("Label"), v: str("Value") }, ["k", "v"]) },
      links: { type: "array", items: obj({ label: str("Label"), url: str("URL") }, ["url"]) },
      palette: { type: "array", description: "The look's colours and materials for the mood board (replaces the whole list), e.g. Royal Oak #a87b4f for floors", items: obj({ name: str("Colour or material name"), hex: str("Colour as #rrggbb"), use: str("Where it's used, a few words") }, ["name", "hex"]) },
      idQuestions: { type: "array", description: "Questions to ask every interior designer we meet (IDs tab → Questions to ask). Replaces the whole list, so read it with get_overview first and send the full list back", items: obj({ group: str("Section, e.g. Water heater"), text: str("The question") }, ["group", "text"]) },
      briefSummary: { type: "array", description: "The key facts at the top of the brief (Brief tab): budget, theme, kids, stay duration… Replaces the whole list, so read it with get_overview first and send the full list back", items: obj({
        k: str("Name, e.g. Theme"), v: str("Value, 1 to 4 words"), note: str("Details behind the value, one short line"), private: bool("Left out when the brief is copied to send, e.g. the budget"),
      }, ["k", "v"]) },
      brief: { type: "array", description: "Our needs and wants to give every interior designer (Brief tab). Replaces the whole list, so read it with get_overview first and send the full list back", items: obj({
        group: str("Room or topic, e.g. Kitchen or Budget"), kind: { type: "string", enum: Object.keys(BRIEF_KINDS), description: "need, want, open (undecided), avoid (don't want) or info (a note)" },
        text: str("The need or want, one short line"), private: bool("Left out when the brief is copied to send, e.g. the budget"),
      }, ["group", "kind", "text"]) },
    }),
    annotations: { idempotentHint: true },
    async run(a) {
      const patch = pick(a, ["name", "address", "type", "area", "style", "notes", "budget", "facts", "links"]);
      if (a.palette !== undefined) patch.palette = cleanPalette(a.palette);
      if (Array.isArray(a.idQuestions)) {
        const had = idQuestions(await db.getHome());
        patch.idQuestions = (a.idQuestions as Args[]).map((q) => ({ group: String(q.group || "General").trim(), text: String(q.text || "").trim() })).filter((q) => q.text)
          .map((q) => ({ id: had.find((h) => h.text === q.text)?.id || db.newId(), ...q }));
      }
      if (Array.isArray(a.briefSummary)) {
        const had = ((await db.getHome()).briefSummary as BriefFact[] | undefined) || [];
        patch.briefSummary = (a.briefSummary as Args[]).map((x) => ({ k: String(x.k || "").trim(), v: String(x.v || "").trim(), ...(x.note ? { note: String(x.note).trim() } : {}), ...(x.private ? { private: true } : {}) })).filter((x) => x.k)
          .map((x) => ({ id: had.find((h) => h.k === x.k)?.id || db.newId(), ...x }));
      }
      if (Array.isArray(a.brief)) {
        const had = ((await db.getHome()).brief as BriefItem[] | undefined) || [];
        patch.brief = (a.brief as Args[]).map((x) => ({ group: String(x.group || "General").trim(), kind: (String(x.kind) in BRIEF_KINDS ? String(x.kind) : "need") as BriefKind, text: String(x.text || "").trim(), ...(x.private ? { private: true } : {}) })).filter((x) => x.text)
          .map((x) => ({ id: had.find((h) => h.text === x.text && h.group === x.group)?.id || db.newId(), ...x }));
      }
      if (a.northDeg !== undefined) patch.northDeg = ((Math.round(Number(a.northDeg)) % 360) + 360) % 360;
      if (a.pin !== undefined) {
        // Some clients send it as text: JSON, or "1.23, 103.4" as copied from Google Maps.
        const nums = typeof a.pin === "string" ? a.pin.match(/-?\d+(?:\.\d+)?/g) || [] : null;
        const p = nums ? { lat: nums[0], lng: nums[1] } : (a.pin as { lat?: unknown; lng?: unknown });
        const pin = { lat: Number(p?.lat), lng: Number(p?.lng), for: pinKey(String(a.address ?? (await db.getHome()).address ?? "")) };
        need(validPin(pin), "The pin needs a latitude and longitude in degrees");
        patch.pin = pin;
      }
      need(Object.keys(patch).length, "Nothing to change");
      const { docs, docFolders, floorPlanImageId, ...home } = (await db.patchHome(patch)) as Args;
      return home;
    },
  },
  {
    name: "save_room",
    title: "Add or rename a room",
    description: "Add a room, or rename one (with its id).",
    inputSchema: obj(withId({ name: str("Room name") }, "room"), ["name"]),
    async run(a) {
      need(String(a.name || "").trim(), "Give the room a name");
      const rooms = await db.getCollection("rooms");
      return present("rooms", await upsert("rooms", a.id, { name: String(a.name).trim() }, () => ({ order: Math.max(0, ...rooms.map((r) => Number(r.order) || 0)) + 1 })), new Map());
    },
  },
  {
    name: "save_checklist_item",
    title: "Add or update a room checklist item",
    description: "A room's checklist holds decisions like Fan or Bed frame, each ticked (yes: we'll have one), struck out (no: we won't) or open, with the types to choose between as options (e.g. Ceiling fan, Standing fan), each also yes / no / open. Give the id, or the room and title to find an existing item (one is added if none matches). Option names are matched case-insensitively; ticking or striking a name that isn't there adds it. An item can also hold questions that help the couple decide, each with their answer and the option it points to.",
    inputSchema: obj(withId({
      room: str("Room name, as listed by get_overview"),
      title: str("The decision, e.g. Fan, Bed frame, Curtains"),
      state: oneOf(CHECK_STATE, "yes (ticked: we'll have it), no (struck out: we won't) or open (undecided)"),
      notes: str("Short notes, replaces what's there"),
      under: str("Title of another checklist item in the same room to nest this one under (e.g. Sofa material under Sofa); \"\" moves it back to the top level"),
      addOptions: { type: "array", items: { type: "string" }, description: "Types to add as undecided options" },
      tick: { type: "array", items: { type: "string" }, description: "Options we want (also ticks the item)" },
      strikeOut: { type: "array", items: { type: "string" }, description: "Options we've ruled out" },
      removeOptions: { type: "array", items: { type: "string" }, description: "Options to delete" },
      questions: {
        type: "array",
        description: "Questions to add or update (matched by their text; only the fields sent change, others are kept)",
        items: obj({
          text: str("The question, e.g. Do we want wok hei?"),
          group: str("Heading it sits under, e.g. How we cook"),
          hint: str("What to consider when answering, in 1-3 short sentences"),
          key: bool("true if it matters most"),
          answer: str("The couple's own answer. Only what they said; leave out if they haven't answered"),
          choice: str("One of the question's choices, word for word as find lists them, when their answer matches one; \"\" clears it. The app then works out what it points to, so leave pointsTo out"),
          pointsTo: str("Name of the option their answer leans towards; \"\" clears it"),
        }, ["text"]),
      },
      removeQuestions: { type: "array", items: { type: "string" }, description: "Questions to delete, by their text" },
    }, "checklist item")),
    async run(a, who) {
      const roomId = a.room !== undefined ? await roomIdFor(a.room) : undefined;
      const title = String(a.title || "").trim();
      let id = a.id as string | undefined;
      if (!id && roomId && title) id = (await db.getCollection("checklist")).find((c) => c.roomId === roomId && String(c.title).toLowerCase() === title.toLowerCase())?.id;
      const existing = id ? await db.getItem("checklist", id) : null;
      need(!id || existing, "No checklist item with that id. Use find with collection checklist.");
      type Opt = { id: string; name: string; state: string };
      let options = ((existing?.options as Opt[]) || []).slice();
      const list = (k: string) => (Array.isArray(a[k]) ? (a[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean) : []);
      const setOpt = (name: string, state?: string) => {
        const i = options.findIndex((o) => o.name.toLowerCase() === name.toLowerCase());
        if (i < 0) options.push({ id: db.newId(), name, state: state || "open" });
        else if (state) options[i] = { ...options[i], state };
      };
      list("addOptions").forEach((n) => setOpt(n));
      list("tick").forEach((n) => setOpt(n, "yes"));
      list("strikeOut").forEach((n) => setOpt(n, "no"));
      const drop = new Set(list("removeOptions").map((n) => n.toLowerCase()));
      options = options.filter((o) => !drop.has(o.name.toLowerCase()));
      const f: Args = { ...pick(a, ["state", "notes"]), options };
      if (title) Object.assign(f, existing ? renamed(existing as never, title) : { title });
      if (Array.isArray(a.questions) || list("removeQuestions").length) {
        const gone = new Set(list("removeQuestions").map((t) => t.toLowerCase()));
        const questions = (questionsFor({ title: String(existing?.title || title), questions: existing?.questions as never }) as Args[]).filter((q) => !gone.has(String(q.text).toLowerCase()));
        for (const sent of (Array.isArray(a.questions) ? a.questions : []) as Args[]) {
          const q = pick(sent || {}, ["text", "group", "hint", "key", "answer"]);
          need(q.text, "Each question needs its text");
          if (sent.choice !== undefined) {
            const said = String(sent.choice ?? "").trim(), labels = choicesFor({ text: String(q.text) }).map((x) => x.label), label = labels.find((x) => x.toLowerCase() === said.toLowerCase());
            need(!said || label, labels.length ? `Choose one of: ${labels.join(" / ")}` : "That question has no choices. Send answer and pointsTo instead.");
            Object.assign(q, { pick: label || "", leanId: "" });
          }
          if (sent.pointsTo !== undefined) {
            const name = String(sent.pointsTo ?? "").trim();
            const o = options.find((x) => x.name.toLowerCase() === name.toLowerCase());
            need(!name || o, `No option called "${name}" on this item. Add it with addOptions first.`);
            q.leanId = o?.id || "";
          }
          const i = questions.findIndex((x) => String(x.text).toLowerCase() === String(q.text).toLowerCase());
          if (i < 0) questions.push({ id: db.newId(), ...q });
          else questions[i] = { ...questions[i], ...q };
        }
        f.questions = questions;
      }
      if (roomId) f.roomId = roomId;
      if (list("tick").length && !a.state) f.state = "yes";
      const all = await db.getCollection("checklist");
      if (a.under !== undefined) {
        const under = String(a.under).trim();
        if (!under) f.parentId = "";
        else {
          const rid = roomId || existing?.roomId;
          const parent = all.find((c) => c.roomId === rid && String(c.title).toLowerCase() === under.toLowerCase());
          need(parent, `No checklist item called "${under}" in that room`);
          need(parent!.id !== id, "An item can't go under itself");
          f.parentId = parent!.id;
        }
      }
      const saved = await upsert("checklist", id, f, () => {
        need(title, "What's the decision? (title)");
        need(roomId, "Say which room (room)");
        return { state: "open", by: who.name, order: Math.max(0, ...all.filter((c) => c.roomId === roomId).map((c) => Number(c.order) || 0)) + 1 };
      });
      return present("checklist", saved, await roomNames());
    },
  },
  {
    name: "save_idea",
    title: "Add or update an idea",
    description: "Add a renovation idea to a room, or update one (with its id). Only the fields you send change.",
    inputSchema: obj(withId(ideaFields, "idea")),
    async run(a, who) {
      const f = pick(a, ["title", "details", "motivation", "worries", "pending", "status", "sourceUrl", "archived"]);
      if (a.room !== undefined) f.roomId = await roomIdFor(a.room);
      const saved = await upsert("ideas", a.id, f, () => {
        need(f.title, "Give the idea a name (title)");
        need(f.roomId, "Say which room the idea is for");
        return { status: "considering", images: [], by: who.name };
      });
      return present("ideas", saved, await roomNames());
    },
  },
  {
    name: "save_worry",
    title: "Add or update a worry about part of a room",
    description: "Note a worry about one part of a room (the bed, floor, wardrobe, window…) and what we found out about it, or update one (with its id), e.g. to add the answer from this chat or mark it sorted. Before adding, use find with collection worries and the room to see if it's already there. Only the fields you send change.",
    inputSchema: obj(withId(worryFields, "worry")),
    async run(a, who) {
      const f = pick(a, ["part", "worry", "answer", "status", "sourceUrl"]);
      if (a.room !== undefined) f.roomId = await roomIdFor(a.room);
      if (f.part === "") f.part = "Whole room";
      if (a.idea !== undefined) {
        const idea = String(a.idea).trim();
        if (idea) need(db.validId(idea) && (await db.getItem("ideas", idea)), "No idea with that id. Use find with collection ideas.");
        f.ideaId = idea;
      }
      const saved = await upsert("worries", a.id, f, () => {
        need(f.worry, "What's the worry? (worry)");
        need(f.roomId, "Say which room it's in (room)");
        return { part: "Whole room", status: "open", by: who.name };
      });
      return present("worries", saved, await roomNames());
    },
  },
  {
    name: "save_todo",
    title: "Add or update a to-do",
    description: "Add a to-do, or update one (with its id), e.g. to tick it off with done: true. Only the fields you send change.",
    inputSchema: obj(withId(todoFields, "to-do")),
    async run(a) {
      const f = pick(a, ["title", "group", "done", "start", "due", "assignee", "notes"]);
      if (f.group === "") f.group = "General";
      const todos = await db.getCollection("todos");
      const saved = await upsert("todos", a.id, f, () => {
        need(f.title, "What's the to-do? (title)");
        return { group: "General", done: false, order: Math.max(0, ...todos.map((x) => Number(x.order) || 0)) + 1 };
      });
      return present("todos", saved, new Map());
    },
  },
  {
    name: "save_expense",
    title: "Add or update spending",
    description: "Record spending (a quote, deposit or purchase), or update one (with its id), e.g. to add a payment by raising paid. Amounts are S$. Only the fields you send change.",
    inputSchema: obj(withId(expenseFields, "expense")),
    async run(a, who) {
      const f = pick(a, ["item", "amount", "paid", "category", "vendor", "date", "paidBy", "notes"]);
      if (a.room !== undefined) f.roomId = (await roomIdFor(a.room, true)) || "";
      if (f.category) need((CATEGORIES as readonly string[]).includes(String(f.category)), `category must be one of: ${CATEGORIES.join(", ")}`);
      const saved = await upsert("expenses", a.id, f, () => {
        need(f.item, "What is this spending for? (item)");
        return { category: "Other", amount: 0, paid: 0, paidBy: who.name, date: today() };
      });
      return present("expenses", saved, await roomNames());
    },
  },
  {
    name: "save_designer",
    title: "Log an interior designer (ID)",
    description: "Log an interior designer we've contacted, or update one (with its id): contact details, how and when we reached them, status, meeting, quote, terms, credentials, rating, scorecard (each criterion 1–5, after meeting them), requirements (which of our ID requirements they meet), pros/cons, next step and follow-up date. Pass log to add a dated entry to their contact log (a call, meeting, message, quote…), plan for their proposed timeline (shown as a Gantt chart of steps), wisprNote to add or change a Wispr Flow note of a meeting (its link, summary and full transcript, saved as given), nextAppt for our next appointment, floorPlanPost to attach the floor plan we went through with them, and inboxPost to attach other photos shared to the inbox. Each ID's checklist (Wispr summary, Wispr transcript, floor plan) shows what's still missing. Only the fields you send change. Use find with collection designers to check they aren't logged already.",
    inputSchema: obj(withId(designerFields, "ID")),
    async run(a, who) {
      const f = pick(a, ["firm", "designer", "phone", "email", "link", "source", "contactedOn", "channel", "status", "meetingOn", "siteVisit", "quote", "quoteOn", "scope", "timeline", "paymentTerms", "warranty", "caseTrust", "hdbLicensed", "experience", "rating", "confidence", "offer", "offerBy", "pros", "cons", "notes", "scoreNotes", "nextStep", "followUp", "nextAppt", "nextApptWhat"]);
      if (f.nextAppt === "") f.nextAppt = null;
      // Numbers can arrive as text from some clients; 0 clears how sure we are.
      if (f.confidence !== undefined) f.confidence = Number(f.confidence) > 0 ? Math.min(10, Math.round(Number(f.confidence))) : null;
      // Only the criteria sent change (saves merge); 0 clears one.
      if (a.scores && typeof a.scores === "object") f.scores = Object.fromEntries(Object.entries(a.scores as Args).filter(([k]) => k in ID_CRITERIA).map(([k, v]) => [k, Number(v) > 0 ? Number(v) : null]));
      if (a.requirements && typeof a.requirements === "object") f.requirements = Object.fromEntries(Object.entries(a.requirements as Args).filter(([k]) => k in ID_REQUIREMENTS).map(([k, v]) => [k, v === true || v === "true"]));
      if (typeof a.plan === "string") { try { a.plan = JSON.parse(a.plan); } catch { need(false, "plan must be a list of steps"); } }
      if (Array.isArray(a.plan)) f.plan = (a.plan as Args[]).filter((p) => String(p.title || "").trim()).map((p) => ({
        id: db.newId(), title: String(p.title).trim(), group: String(p.phase || "Timeline").trim(),
        start: p.start || p.due || undefined, due: p.due || p.start || undefined, notes: p.notes ? String(p.notes).trim() : undefined, done: !!p.done,
      }));
      if (a.inboxPost) {
        need(db.validId(a.inboxPost), "That inbox id doesn't look right");
        const post = await db.getItem("inbox", a.inboxPost as string);
        need(post, "No inbox post with that id. Use find with collection inbox.");
        const imgs = (post!.images as string[] | undefined) || [];
        need(imgs.length, "That inbox post has no photos");
        const prior = a.id && db.validId(a.id) ? ((await db.getItem("designers", a.id as string))?.photos as string[] | undefined) || [] : [];
        f.photos = [...prior, ...imgs.filter((i) => !prior.includes(i))];
      }
      if (a.floorPlanPost) {
        need(db.validId(a.floorPlanPost), "That inbox id doesn't look right");
        const post = await db.getItem("inbox", a.floorPlanPost as string);
        need(post, "No inbox post with that id. Use find with collection inbox.");
        const imgs = (post!.images as string[] | undefined) || [];
        need(imgs.length, "That inbox post has no photos");
        const prior = a.id && db.validId(a.id) ? ((await db.getItem("designers", a.id as string))?.floorPlan as string[] | undefined) || [] : [];
        f.floorPlan = [...prior, ...imgs.filter((i) => !prior.includes(i))];
      }
      if (a.wisprNote && typeof a.wisprNote === "object") {
        const w = a.wisprNote as Args;
        const text = (k: string) => (w[k] === undefined ? undefined : String(w[k]).trim());
        const prior = a.id && db.validId(a.id) ? ((await db.getItem("designers", a.id as string))?.wisprNotes as Args[] | undefined) || [] : [];
        const patch = Object.fromEntries(Object.entries({ date: w.date, title: text("title"), link: text("link"), summary: text("summary"), transcript: text("transcript") }).filter(([, v]) => v !== undefined));
        if (w.id) {
          need(prior.some((n) => n.id === w.id), "No Wispr note with that id on this ID");
          f.wisprNotes = prior.map((n) => (n.id === w.id ? { ...n, ...patch } : n));
        } else {
          need(patch.link || patch.summary || patch.transcript, "The Wispr note needs a link, summary or transcript");
          f.wisprNotes = [...prior, { id: db.newId(), date: today(), title: "Meeting", ...patch, by: who.name }];
        }
      }
      const entry = a.log as Args | undefined;
      let log: Args[] | undefined;
      if (entry) {
        need(String(entry.note || "").trim(), "The log entry needs a note");
        const prior = a.id && db.validId(a.id) ? ((await db.getItem("designers", a.id as string))?.log as Args[] | undefined) || [] : [];
        log = [...prior, { id: db.newId(), date: entry.date || today(), kind: entry.kind || "Message", note: String(entry.note).trim(), by: who.name }];
      }
      const saved = await upsert("designers", a.id, { ...f, ...(log ? { log } : {}) }, () => {
        need(f.firm, "Give the firm or designer's name (firm)");
        return { status: "contacted", contactedOn: today(), quoteImages: [], log: [], by: who.name };
      });
      return present("designers", saved, new Map());
    },
  },
  {
    name: "save_product",
    title: "Add or update furniture or an appliance",
    description: "Add an item to the buy list (furniture, appliances, lighting… we're buying), or update one (with its id from find, collection products): brand, model, specs, supplier, price range seen, actual price, status, room. Only the fields you send change. Before adding, use find with collection products to avoid duplicates.",
    inputSchema: obj(withId(productFields, "item")),
    async run(a, who) {
      const f = pick(a, ["name", "kind", "status", "necessity", "brand", "model", "supplier", "link", "priceLow", "priceHigh", "price", "qty", "specs", "size", "colour", "warranty", "deliveryOn", "dislikes", "notes", "types"]);
      // Some clients send the list as JSON text; store it as a real list.
      if (typeof f.types === "string") {
        try { f.types = JSON.parse(f.types as string); } catch { need(false, "types must be a list of { name, pros, cons }"); }
      }
      if (f.types !== undefined) {
        need(Array.isArray(f.types), "types must be a list of { name, pros, cons }");
        const list = (l: unknown) => (Array.isArray(l) ? l.map((x) => String(x).trim()).filter(Boolean).slice(0, 3) : []);
        f.types = (f.types as Args[]).filter((t) => t && String(t.name || "").trim()).map((t) => ({ name: String(t.name).trim(), pros: list(t.pros), cons: list(t.cons) }));
      }
      if (Array.isArray(a.rooms) && a.rooms.length) {
        const ps: { roomId: string; qty: number }[] = [];
        for (const x of a.rooms as Args[]) {
          const roomId = (await roomIdFor(x.room, true)) || "";
          const n = Math.max(1, Math.round(Number(x.qty) || 1));
          const same = ps.find((y) => y.roomId === roomId);
          if (same) same.qty += n; else ps.push({ roomId, qty: n });
        }
        const total = ps.reduce((t, x) => t + x.qty, 0);
        f.roomId = ps[0].roomId;
        f.qty = total;
        f.rooms = ps.length > 1 ? ps : a.id ? null : undefined;
      } else if (a.room !== undefined || a.qty !== undefined) {
        // A single room or quantity replaces any split across rooms.
        if (a.room !== undefined) f.roomId = (await roomIdFor(a.room, true)) || "";
        if (a.id) f.rooms = null;
      }
      let photo: string | undefined;
      if (a.imageUrl) {
        const u = String(a.imageUrl).trim();
        need(/^https?:\/\//i.test(u), "imageUrl must be an http(s) link");
        photo = (await storeRemoteImage(u)) || undefined;
        need(photo, "Couldn't download an image from that link (it must be a public JPEG, PNG, WebP or GIF under 5.5 MB)");
      }
      if (photo && a.id && db.validId(a.id)) {
        const prior = ((await db.getItem("products", a.id as string))?.images as string[] | undefined) || [];
        f.images = [...prior, photo];
      }
      const saved = await upsert("products", a.id, f, () => {
        need(f.name, "What is it? (name)");
        return { kind: "Furniture", status: "decided", images: photo ? [photo] : [], by: who.name };
      });
      return present("products", saved, await roomNames());
    },
  },
  {
    name: "save_contact",
    title: "Add or update a contact",
    description: "Add a contact (contractor, supplier, aircon…), or update one (with its id). Interior designers go in save_designer instead.",
    inputSchema: obj(withId(contactFields, "contact")),
    async run(a) {
      const f = pick(a, ["name", "role", "phone", "email", "link", "notes"]);
      return present("contacts", await upsert("contacts", a.id, f, () => { need(f.name, "Add a name"); return {}; }), new Map());
    },
  },
  {
    name: "add_to_inbox",
    title: "Save a link to the inbox",
    description: "Save a TikTok, Instagram, YouTube or web link to the inbox for sorting later. TikTok and YouTube captions and cover images are pulled in automatically.",
    inputSchema: obj({ url: str("The link"), note: str("Why it's worth keeping (optional)") }, ["url"]),
    async run(a, who) {
      try {
        const { images, ...item } = await addToInbox({ url: String(a.url || ""), note: String(a.note || "") }, who.name);
        return { ...item, photos: Array.isArray(images) ? images.length : 0 };
      } catch (e) {
        throw new UserError(e instanceof Error ? e.message : "Couldn't save that link");
      }
    },
  },
  {
    name: "upload_link",
    title: "Get a link to upload pictures",
    description: "Pictures pasted into the chat can't be passed to tools, so this makes a link (valid 1 hour) that adds pictures straight to one place: designer-floor-plan (the floor plan we went through with an ID, ticks its checklist), designer-photos (an ID's meeting photos & sketches), designer-quote (an ID's quotation), idea-photos, product-photos (id from find), or inbox (no id). Give the person the link: they open it and pick or paste the picture(s). If you can read the picture file yourself, POST its bytes to the link with its Content-Type (JPEG, PNG, WebP or GIF, up to 5.5 MB; one picture per request).",
    inputSchema: obj({
      to: oneOf(Object.keys(UPLOAD_TARGETS), "Where the pictures go"),
      id: str("Id of the ID, idea or product (from find). Not needed for inbox"),
    }, ["to"]),
    async run(a, who) {
      need(who.origin, "Upload links aren't available here");
      try {
        return { ...(await uploadLink(who.origin!, a.to as UploadTarget, a.id ? String(a.id) : undefined, who.name)), tell: "Open the link and pick or paste the picture(s); it shows a tick for each one added." };
      } catch (e) {
        need(false, e instanceof Error ? e.message : "Couldn't make an upload link");
      }
    },
  },
  {
    name: "add_idea_photo",
    title: "Add a photo to an idea",
    description: "Attach a photo to an idea, so renders can copy its look. Take the photos of an inbox post (inboxPost: its id from find with collection inbox; photos shared from the phone arrive there as \"photo\" posts), or download one from a public image link (imageUrl). Photos sent in this chat can't be passed here: ask the person to share the picture to Reno HQ from their phone first, then use its inbox post.",
    inputSchema: obj({
      idea: str("Id of the idea (from find)"),
      inboxPost: str("Id of an inbox post whose photos to add"),
      imageUrl: str("Link to a public JPEG, PNG, WebP or GIF image"),
    }, ["idea"]),
    async run(a) {
      need(db.validId(a.idea), "Give the idea's id (from find)");
      const idea = await db.getItem("ideas", a.idea as string);
      need(idea, "No idea with that id. Use find with collection ideas.");
      need(a.inboxPost || a.imageUrl, "Give inboxPost or imageUrl");
      const add: string[] = [];
      let post: db.Item | null = null;
      if (a.inboxPost) {
        need(db.validId(a.inboxPost), "That inbox id doesn't look right");
        post = await db.getItem("inbox", a.inboxPost as string);
        need(post, "No inbox post with that id. Use find with collection inbox.");
        const imgs = (post!.images as string[] | undefined) || [];
        need(imgs.length, "That inbox post has no photos");
        add.push(...imgs);
      }
      if (a.imageUrl) {
        const u = String(a.imageUrl).trim();
        need(/^https?:\/\//i.test(u), "imageUrl must be an http(s) link");
        const id = await storeRemoteImage(u);
        need(id, "Couldn't download an image from that link (it must be a public JPEG, PNG, WebP or GIF under 5.5 MB)");
        add.push(id!);
      }
      const before = (idea!.images as string[] | undefined) || [];
      const images = [...before, ...add.filter((id) => !before.includes(id))];
      const saved = await db.upsert("ideas", { id: idea!.id, images });
      if (post && post.status === "new") await db.upsert("inbox", { id: post.id, status: "converted" });
      return { ...present("ideas", saved, await roomNames()), added: images.length - before.length };
    },
  },
  {
    name: "render_room",
    title: "Render a room",
    description: "Start an AI render of a room from chosen ideas (their details and photos). kind \"360\" (default where the room has 360° photos) redesigns the room in the app's 360° walk-through, six views, a few minutes; kind \"image\" makes one picture. It runs in the background: check it with render_status. Renders cost Gemini credits, so start one only when asked.",
    inputSchema: obj({
      room: str("Room name, as listed by get_overview"),
      ideas: { type: "array", items: { type: "string" }, description: "Ids of the ideas to show (from find)" },
      kind: oneOf(["360", "image"], "360 (walk-through) or image"),
      note: str("Extra direction, e.g. put the laundry wall on the wall opposite the window"),
    }, ["room"]),
    async run(a, who) {
      const roomId = await roomIdFor(a.room);
      const ids = Array.isArray(a.ideas) ? a.ideas.map(String) : [];
      for (const id of ids) need(db.validId(id) && (await db.getItem("ideas", id)), `No idea with id ${id}. Use find with collection ideas.`);
      try {
        const r = await createRender({ roomId, ideaIds: ids, note: a.note, kind: a.kind === "image" ? "flat" : "tour" }, who.name);
        return { id: r.id, status: r.status, kind: r.kind === "tour" ? "360" : "image", error: r.error || undefined, room: (await roomNames()).get(roomId!) };
      } catch (e) {
        if (e instanceof RenderError) throw new UserError(`${e.message}${a.kind === "image" ? "" : ". Try kind \"image\"."}`);
        throw e;
      }
    },
  },
  {
    name: "render_status",
    title: "Check renders",
    description: "The latest renders of a room (or of the whole home): pending (with how many of the six 360° views are done), done or error, with the ideas used. Finished renders are seen in the app: Rooms tab, or Walk through in 360° → Our design / Compare.",
    inputSchema: obj({ room: str("Only this room (optional)"), limit: { type: "integer", minimum: 1, maximum: 20, description: "Most renders to return (default 5)" } }),
    annotations: { readOnlyHint: true },
    async run(a) {
      const rid = a.room ? await roomIdFor(a.room) : undefined;
      const [renders, ideas, rooms] = await Promise.all([db.getCollection("renders"), db.getCollection("ideas"), roomNames()]);
      const title = new Map(ideas.map((i) => [i.id, String(i.title)]));
      return renders.filter((r) => !rid || r.roomId === rid).sort((x, y) => Number(y.createdAt) - Number(x.createdAt)).slice(0, Math.min(Number(a.limit) || 5, 20)).map((r) => ({
        id: r.id, room: rooms.get(String(r.roomId)), kind: r.kind === "tour" ? "360" : "image", status: r.status,
        ...(r.kind === "tour" && r.status === "pending" ? { viewsDone: `${Number(r.progress) || 0} of 6` } : {}),
        ...(r.error ? { error: r.error } : {}),
        ideas: ((r.ideaIds as string[]) || []).map((id) => title.get(id) || "(deleted idea)"),
        note: r.note || undefined, by: r.by, createdAt: new Date(Number(r.createdAt)).toISOString().slice(0, 16).replace("T", " ") + " UTC",
      }));
    },
  },
  {
    name: "delete_item",
    title: "Delete an item",
    description: "Permanently delete an idea, worry, to-do, expense, interior designer, contact, inbox post, buy-list item (products), room checklist item (checklist) or room. Confirm with the person first. A room can only be deleted once it has no ideas or worries.",
    inputSchema: obj({ collection: oneOf(FINDABLE, "What kind of item"), id: str("The item's id, from find") }, ["collection", "id"]),
    annotations: { destructiveHint: true },
    async run(a) {
      const col = String(a.collection) as db.Collection;
      need((FINDABLE as readonly string[]).includes(col) && db.validId(a.id), "Give a collection and an id from find");
      const item = await db.getItem(col, a.id as string);
      need(item, "Nothing with that id");
      if (col === "rooms") need(!(await db.getCollection("ideas")).some((i) => i.roomId === a.id), "Move or delete this room's ideas first");
      if (col === "rooms") need(!(await db.getCollection("worries")).some((i) => i.roomId === a.id), "Move or delete this room's worries first");
      if (col === "rooms") for (const c of (await db.getCollection("checklist")).filter((c) => c.roomId === a.id)) await db.remove("checklist", c.id);
      await db.remove(col, a.id as string);
      return { deleted: true, collection: col, id: a.id, was: item!.title || item!.worry || item!.name || item!.item || item!.firm || item!.url };
    },
  },
];
