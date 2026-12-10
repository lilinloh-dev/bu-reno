import * as db from "./store.mts";
import { addToInbox } from "./inbox.mts";

/** The Claude connector's tools: the same data and rules as the web app. */

type Args = Record<string, unknown>;
type Who = { name: string; email: string };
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
const WORRY_STATUS = ["open", "sorted"] as const;
const FINDABLE = ["ideas", "worries", "todos", "expenses", "designers", "contacts", "inbox", "rooms"] as const;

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
function present(col: string, item: db.Item, rooms: Map<string, string>) {
  const { updatedAt, images, quoteImages, ...rest } = item as Args & { id: string };
  const out: Args = { ...rest };
  if (Array.isArray(images)) out.photos = images.length;
  if (Array.isArray(quoteImages)) out.quotePhotos = quoteImages.length;
  if (typeof item.roomId === "string") { out.room = rooms.get(item.roomId) || "(deleted room)"; delete out.roomId; }
  if (col === "expenses" && !item.roomId) out.room = "Whole home";
  if (typeof item.createdAt === "number") out.createdAt = new Date(item.createdAt).toISOString().slice(0, 10);
  return out;
}

const ideaFields = {
  title: str("Short name of the idea, e.g. Hidden switches"),
  room: str("Room name, as listed by get_overview"),
  details: str("What it is: size, material, model, where it goes"),
  motivation: str("Why we want it"),
  worries: str("What could go wrong, and possible fixes"),
  pending: str("Things still to decide"),
  status: oneOf(IDEA_STATUS, "considering (default), decided, or rejected (shown as Dropped)"),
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
  title: str("The to-do"),
  group: str("Section, e.g. Before key collection. Reuse an existing section where one fits"),
  done: bool("Ticked off"),
  due: date("Due date"),
  assignee: str("Who's doing it"),
  notes: str("Notes"),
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
  scores: obj(Object.fromEntries(Object.entries(ID_CRITERIA).map(([k, label]) => [k, { type: "integer", minimum: 0, maximum: 5, description: `${label}: 1–5 (0 clears it)` }]))),
  scoreNotes: str("Scorecard notes: what stood out in the meeting"),
  pros: str("Pros"), cons: str("Cons / red flags"), notes: str("Notes"),
  nextStep: str("Next step, e.g. Chase revised quote"),
  followUp: date("Follow up by"),
  log: obj({ date: date("When (defaults to today)"), kind: oneOf(LOG_KINDS, "Type of contact"), note: str("What was discussed, promised or sent") }, ["note"]),
};

const withId = (fields: Schema, what: string) => ({ id: str(`Id of the ${what} to update. Leave out to add a new one.`), ...fields });

export const TOOLS: Tool[] = [
  {
    name: "get_overview",
    title: "Renovation overview",
    description: "Start here. Home details, budget and spending totals, rooms with idea counts, open and overdue to-dos, interior designers (IDs) with follow-ups due, unsorted inbox count and today's date in Singapore.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true },
    async run() {
      const s = (await db.getState()) as unknown as Record<string, db.Item[]> & { home: Args };
      const t = today();
      const { docs, floorPlanImageId, updatedAt, ...home } = s.home as Args;
      const committed = s.expenses.reduce((n, e) => n + (Number(e.amount) || 0), 0);
      const paid = s.expenses.reduce((n, e) => n + (Number(e.paid) || 0), 0);
      const open = s.todos.filter((x) => !x.done);
      const usedUrls = new Set(s.ideas.map((i) => i.sourceUrl).filter(Boolean));
      const active = s.designers.filter((d) => !["dropped", "engaged"].includes(String(d.status)));
      return {
        today: t,
        home: { ...home, documents: Array.isArray(docs) ? docs.map((d: Args) => d.title) : [] },
        money: { budget: home.budget || null, committed, paid, owed: committed - paid, leftInBudget: home.budget ? Number(home.budget) - committed : null },
        rooms: [...s.rooms].sort((a, b) => Number(a.order) - Number(b.order)).map((r) => ({
          id: r.id, name: r.name,
          ideas: s.ideas.filter((i) => i.roomId === r.id).length,
          decided: s.ideas.filter((i) => i.roomId === r.id && i.status === "decided").length,
          openWorries: s.worries.filter((w) => w.roomId === r.id && w.status !== "sorted").length,
          parts: [...new Set(s.worries.filter((w) => w.roomId === r.id).map((w) => String(w.part)))],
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
          quotes: s.designers.filter((d) => d.quote && d.status !== "dropped").map((d) => ({ id: d.id, firm: d.firm, quote: d.quote })).sort((a, b) => Number(a.quote) - Number(b.quote)),
        },
        inbox: { unsorted: s.inbox.filter((i) => i.status === "new" && !usedUrls.has(i.url)).length },
        contacts: s.contacts.length,
      };
    },
  },
  {
    name: "find",
    title: "Find items",
    description: "List or search ideas, worries (per part of a room), to-dos, spending (expenses), interior designers (designers), contacts, inbox posts or rooms. Returns ids to use with the save_* and delete tools.",
    inputSchema: obj({
      collection: oneOf(FINDABLE, "What to look in"),
      query: str("Words to match anywhere in the item (optional)"),
      room: str("Only this room (ideas, worries and expenses)"),
      status: str("Only this status. ideas: considering/decided/rejected. worries: open/sorted. todos: open/done. expenses: paid/unpaid. designers: contacted/meeting/quoted/shortlisted/engaged/dropped. inbox: new/converted/archived"),
      limit: { type: "integer", minimum: 1, maximum: 200, description: "Most items to return (default 50)" },
    }, ["collection"]),
    annotations: { readOnlyHint: true },
    async run(a) {
      const col = String(a.collection) as db.Collection;
      need((FINDABLE as readonly string[]).includes(col), `collection must be one of ${FINDABLE.join(", ")}`);
      let items = await db.getCollection(col);
      const rooms = await roomNames();
      if (a.room) { const rid = await roomIdFor(a.room, col === "expenses"); items = items.filter((i) => (i.roomId || undefined) === rid); }
      const st = String(a.status || "").toLowerCase();
      if (st) items = items.filter((i) =>
        col === "todos" ? (st === "done") === !!i.done
        : col === "expenses" ? (st === "paid") === (Number(i.paid) >= Number(i.amount) && Number(i.amount) > 0)
        : String(i.status) === st);
      const q = String(a.query || "").toLowerCase().trim();
      if (q) items = items.filter((i) => JSON.stringify(present(col, i, rooms)).toLowerCase().includes(q));
      items.sort((x, y) => col === "todos" || col === "rooms" ? Number(x.order) - Number(y.order) : Number(y.createdAt || 0) - Number(x.createdAt || 0));
      const limit = Math.min(Number(a.limit) || 50, 200);
      return { total: items.length, showing: Math.min(limit, items.length), items: items.slice(0, limit).map((i) => present(col, i, rooms)) };
    },
  },
  {
    name: "update_home",
    title: "Update home details",
    description: "Change the home's details. Only the fields you send change. facts and links replace the whole list, so read them with get_overview first and send the full list back.",
    inputSchema: obj({
      name: str("Name for the home"), address: str("Address"), type: str("Flat type, e.g. 4-room BTO"), area: str("Floor area"),
      style: str("Overall style"), notes: str("Notes"), budget: num("Total budget in S$"),
      facts: { type: "array", description: "Key facts: sizes, key dates, specs", items: obj({ k: str("Label"), v: str("Value") }, ["k", "v"]) },
      links: { type: "array", items: obj({ label: str("Label"), url: str("URL") }, ["url"]) },
    }),
    annotations: { idempotentHint: true },
    async run(a) {
      const patch = pick(a, ["name", "address", "type", "area", "style", "notes", "budget", "facts", "links"]);
      need(Object.keys(patch).length, "Nothing to change");
      const { docs, floorPlanImageId, ...home } = (await db.patchHome(patch)) as Args;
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
    name: "save_idea",
    title: "Add or update an idea",
    description: "Add a renovation idea to a room, or update one (with its id). Only the fields you send change.",
    inputSchema: obj(withId(ideaFields, "idea")),
    async run(a, who) {
      const f = pick(a, ["title", "details", "motivation", "worries", "pending", "status", "sourceUrl"]);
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
      const f = pick(a, ["title", "group", "done", "due", "assignee", "notes"]);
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
    description: "Log an interior designer we've contacted, or update one (with its id): contact details, how and when we reached them, status, meeting, quote, terms, credentials, rating, scorecard (each criterion 1–5, after meeting them), pros/cons, next step and follow-up date. Pass log to add a dated entry to their contact log (a call, meeting, message, quote…). Only the fields you send change. Use find with collection designers to check they aren't logged already.",
    inputSchema: obj(withId(designerFields, "ID")),
    async run(a, who) {
      const f = pick(a, ["firm", "designer", "phone", "email", "link", "source", "contactedOn", "channel", "status", "meetingOn", "siteVisit", "quote", "quoteOn", "scope", "timeline", "paymentTerms", "warranty", "caseTrust", "hdbLicensed", "experience", "rating", "pros", "cons", "notes", "scoreNotes", "nextStep", "followUp"]);
      // Only the criteria sent change (saves merge); 0 clears one.
      if (a.scores && typeof a.scores === "object") f.scores = Object.fromEntries(Object.entries(a.scores as Args).filter(([k]) => k in ID_CRITERIA).map(([k, v]) => [k, Number(v) > 0 ? Number(v) : null]));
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
    name: "delete_item",
    title: "Delete an item",
    description: "Permanently delete an idea, worry, to-do, expense, interior designer, contact, inbox post or room. Confirm with the person first. A room can only be deleted once it has no ideas or worries.",
    inputSchema: obj({ collection: oneOf(FINDABLE, "What kind of item"), id: str("The item's id, from find") }, ["collection", "id"]),
    annotations: { destructiveHint: true },
    async run(a) {
      const col = String(a.collection) as db.Collection;
      need((FINDABLE as readonly string[]).includes(col) && db.validId(a.id), "Give a collection and an id from find");
      const item = await db.getItem(col, a.id as string);
      need(item, "Nothing with that id");
      if (col === "rooms") need(!(await db.getCollection("ideas")).some((i) => i.roomId === a.id), "Move or delete this room's ideas first");
      if (col === "rooms") need(!(await db.getCollection("worries")).some((i) => i.roomId === a.id), "Move or delete this room's worries first");
      await db.remove(col, a.id as string);
      return { deleted: true, collection: col, id: a.id, was: item!.title || item!.worry || item!.name || item!.item || item!.firm || item!.url };
    },
  },
];
