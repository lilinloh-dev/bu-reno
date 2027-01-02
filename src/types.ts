export type User = { email: string; name: string; picture?: string };

export type Doc = { imageId: string; title: string; pdf?: boolean; previewId?: string; /** The folder it is in (Home.docFolders); none = outside any folder. */ folderId?: string };
export type DocFolder = { id: string; name: string };

export type Home = {
  name?: string; address?: string; type?: string; area?: string; style?: string; notes?: string;
  budget?: number; floorPlanImageId?: string;
  /** Where north points on the floor plan, degrees clockwise from the top of the plan. */
  northDeg?: number;
  /** Budget set aside for each spending bucket (renovation, fittings, appliances, furniture), in S$. */
  allocations?: Partial<Record<"renovation" | "fittings" | "appliances" | "furniture", number>>;
  /** The home's spot on the map (see src/place.ts). */
  pin?: Pin;
  /** The colours and materials of the look, shown on the mood board. */
  palette?: Swatch[];
  facts?: { k: string; v: string }[];
  links?: { label: string; url: string }[];
  /** Plans and documents: an image, or a PDF (`pdf`) with a JPEG of its first page (`previewId`). */
  docs?: Doc[];
  /** Folders for the plans and documents. */
  docFolders?: DocFolder[];
  /** Where furniture stands in the 3D view, by piece ("m:<room>:<piece>" for the model's rough furniture, "p:<product id>" for Buy list items). null = back to the default. */
  layout3d?: Record<string, Place3D | null>;
  /** The kitchen top's sintered stone, by its id in src/stones.ts; none or null = the first, "plain" = plain white. */
  worktop?: string | null;
  /** The vinyl floor in the 3D view, by its id in src/floors.ts; none = HDB's. */
  floor?: string | null;
  /** The gas water heater's colour in the 3D view, by its id in src/heater3d.ts; none = the first. */
  heater?: string | null;
  /** The coffee machine and water dispenser on the pantry counter in the 3D view, by their ids in src/coffee3d.ts and src/dispenser3d.ts; none = the first. */
  coffee?: string | null; dispenser?: string | null;
  /** The 3D view's overall look, by its id in src/theme3d.ts; none = the first. */
  look3d?: string | null;
  /** The daily routine acted out in the 3D view (src/routine3d.ts); none or null = the example. */
  routine?: Routine | null;
  /** Questions to ask every ID we meet; none = the starting list in src/idquestions.ts. */
  idQuestions?: IdQuestion[];
  /** Our needs and wants for the home, to give every ID (Brief tab). */
  brief?: BriefItem[];
  /** The key facts at the top of the brief (budget, theme, kids…); none = the starting list in src/brief.ts. */
  briefSummary?: BriefFact[];
};
export type BriefKind = "need" | "want" | "open" | "avoid" | "info";
/** One key fact at the top of our brief: a short value, with any details in `note`. `private`: left out of the copied text unless asked for. */
export type BriefFact = { id: string; k: string; v: string; note?: string; private?: boolean };
/** One line of our brief, under a room or topic. `private`: left out of the copied text unless asked for (e.g. the budget). */
export type BriefItem = { id: string; group: string; kind: BriefKind; text: string; private?: boolean };
export type IdQuestion = { id: string; group: string; text: string };
/** What someone does from a time (minutes after midnight): an activity's id. */
export type RoutineStep = { at: number; act: string };
export type Routine = { people: { name: string; /** How their figure is drawn (src/person3d.ts). */ look?: "shirt" | "dress"; steps: RoutineStep[] }[] };

/** A piece of furniture's spot in the 3D view: its centre on the plan (mm), turned `rot` degrees (0, 90, 180, 270). */
export type Place3D = { room: string; x: number; y: number; rot: number; hidden?: boolean; /** What stands here instead: an id from the furniture library (src/library.ts). */ model?: string | null; /** Which plan it was arranged on (PLAN_VERSION in src/fitout3d.ts); older spots give way to a newer plan's. */ plan?: number };

/** A map pin, and the place it was put there for: the postal code, or the address without its unit. */
export type Pin = { lat: number; lng: number; for: string };

export type Swatch = { name: string; hex: string; use?: string };
export type Room = { id: string; name: string; order: number };
export type IdeaStatus = "considering" | "decided" | "rejected";
export type Idea = {
  id: string; roomId: string; title: string; details?: string; motivation?: string; worries?: string; pending?: string;
  status: IdeaStatus; images: string[]; sourceUrl?: string; by?: string; createdAt: number;
  /** Kept off the mood board shared with interior designers. */
  offBoard?: boolean;
  /** Archived: hidden from the room's ideas, the plan and the mood board, but kept. */
  archived?: boolean;
};
export type WorryStatus = "open" | "sorted";
/** A worry about one part of a room (bed, floor, wardrobe…), with the answer or fixes found, e.g. from a Claude chat. */
export type Worry = {
  id: string; roomId: string; part: string; worry: string; answer?: string; status: WorryStatus;
  ideaId?: string; sourceUrl?: string; by?: string; createdAt: number;
};
export type Todo = { id: string; title: string; group: string; done: boolean; /** Start date (YYYY-MM-DD): with `due`, the to-do's bar on the timeline. */ start?: string; due?: string; assignee?: string; notes?: string; order: number; createdAt: number };
export type Expense = { id: string; item: string; category: string; roomId?: string; vendor?: string; amount: number; paid: number; date?: string; paidBy?: string; notes?: string; createdAt: number };
export type Render = {
  id: string; roomId: string; ideaIds: string[]; note?: string; prompt: string; aspect: string;
  status: "pending" | "done" | "error"; imageId?: string; error?: string; parentImageId?: string; by?: string; createdAt: number;
  /** Made from a view in the 3D model: the picture of it that was rendered. */
  viewImageId?: string;
  /** "tour": a 360° render, stored as six photos (see src/tour.ts) in `faces`, `progress` of 6 done so far. */
  kind?: "tour"; faces?: string[]; fov?: number; progress?: number;
  /** "unit": made from the tour photos mirrored to match our unit's floor plan. Older 360° renders are mirrored when shown. */
  orient?: "unit";
};
export type Suggestion = { room?: string; title?: string; details?: string; motivation?: string; worries?: string; pending?: string };
export type InboxItem = {
  id: string; url: string; platform: string; title?: string; author?: string; note?: string; images: string[];
  status: "new" | "converted" | "archived"; suggestion?: Suggestion; by?: string; createdAt: number;
};
export type Contact = { id: string; name: string; role?: string; phone?: string; email?: string; link?: string; notes?: string; createdAt: number };

export type DesignerStatus = "contacted" | "meeting" | "quoted" | "shortlisted" | "engaged" | "dropped";
export type DesignerLog = { id: string; date: string; kind: string; note: string; by?: string };
/** Whether a Wispr PDF holds the summary or the transcript, going by its name. One that names neither counts as both. */
export const wisprPdfHas = (part: "summary" | "transcript", title: string) => {
  const named = /summary|transcript/i.test(title);
  return !named || title.toLowerCase().includes(part);
};
/** A meeting or call recorded with Wispr Flow: the shared note's link, its summary and the full transcript. */
export type WisprNote = { id: string; date: string; title: string; link?: string; summary?: string; transcript?: string; by?: string };
/** What we score each ID on after meeting them, 1–5 each. Same keys as the connector (server/lib/tools.mts). */
export const ID_CRITERIA = [
  { key: "listening", label: "Listens to what we want", hint: "Or pushes their own style?" },
  { key: "clarity", label: "Clear, straight answers", hint: "Or sales talk and vague replies?" },
  { key: "ideas", label: "Practical ideas for our layout", hint: "Understands PPVC limits, storage, how we live" },
  { key: "quote", label: "Itemised, transparent quote", hint: "Exclusions stated: aircon, lights, permits…" },
  { key: "references", label: "Past clients we can speak to", hint: "Of this designer, not just the firm" },
  { key: "management", label: "Manages the site personally", hint: "Site visits, WhatsApp updates, defects" },
  { key: "rapport", label: "Easy to work with for months", hint: "Would we be happy messaging them every few days?" },
] as const;
export type ScoreKey = (typeof ID_CRITERIA)[number]["key"];
/** A missing or null score means not scored yet (null is how a score is cleared, since saves merge). */
export type Scores = Partial<Record<ScoreKey, number | null>>;

/** Average of the criteria scored so far, and how many were scored. */
export function scoreSummary(scores?: Scores) {
  const vals = ID_CRITERIA.map((c) => scores?.[c.key]).filter((v): v is number => typeof v === "number" && v > 0);
  return { avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0, count: vals.length, of: ID_CRITERIA.length };
}

/** What we need from any ID we pick, ticked per ID once they confirm it. Same keys as the connector (server/lib/tools.mts). */
export const ID_REQUIREMENTS = [
  { key: "spacePlan", label: "2D space planning (AutoCAD)" },
  { key: "projectMgmt", label: "Project management" },
  { key: "detailDrawing", label: "Detail drawings" },
  { key: "model3d", label: "3D modelling" },
  { key: "renoFlow", label: "Explains the reno flow" },
  { key: "schedule", label: "Provides a project schedule" },
  { key: "materials", label: "Explains materials" },
  { key: "location", label: "Location & facilities" },
  { key: "professional", label: "Professional & affordable" },
] as const;
export type Requirements = Partial<Record<(typeof ID_REQUIREMENTS)[number]["key"], boolean>>;

/** An interior designer (ID) firm we've contacted, with everything we need to compare them. */
export type Designer = {
  id: string; firm: string; designer?: string; phone?: string; email?: string; link?: string;
  source?: string; contactedOn?: string; channel?: string; status: DesignerStatus;
  meetingOn?: string; siteVisit?: boolean;
  quote?: number; quoteOn?: string; quoteImages: string[]; scope?: string;
  timeline?: string; paymentTerms?: string; warranty?: string;
  caseTrust?: boolean; hdbLicensed?: boolean; experience?: string;
  rating?: number; pros?: string; cons?: string; notes?: string;
  /** How sure we are we'd go with them, 0–10. */
  confidence?: number;
  /** A promo or deal (e.g. GST waived) and the date we must commit by to get it. */
  offer?: string; offerBy?: string;
  scores?: Scores; scoreNotes?: string;
  /** Which of ID_REQUIREMENTS they meet. */
  requirements?: Requirements;
  nextStep?: string; followUp?: string;
  /** Meeting photos and sketches, e.g. samples or a sketch. */
  photos?: string[];
  /** Their layout: the one they proposed, or the floor plan we went through with them. The first shows on their card. */
  floorPlan?: string[];
  /** Our next appointment with them (YYYY-MM-DD or YYYY-MM-DDTHH:mm) and what it's for. */
  nextAppt?: string; nextApptWhat?: string;
  /** Their proposed timeline for our reno, shown as its own Gantt chart. */
  plan?: PlanStep[];
  /** Wispr Flow notes from meetings and calls with them. */
  wisprNotes?: WisprNote[];
  /** PDFs of Wispr summaries and transcripts, newest first. */
  wisprPdfs?: Doc[];
  log: DesignerLog[]; by?: string; createdAt: number;
};
/** One step of an ID's timeline; group is its phase. */
export type PlanStep = { id: string; title: string; group: string; start?: string; due?: string; notes?: string; done: boolean; assignee?: string };

export type ProductPlace = { roomId: string; qty: number };
export type ProductStatus = "considering" | "decided" | "ordered" | "delivered" | "dropped";
/** Pros and cons may start with a category, e.g. "Cost: Cheap" (see TYPE_CATEGORIES). */
export type ProductType = { name: string; pros: string[]; cons: string[] };
/** `color` is the main finish, `wood` the frame and legs; `side` is where an L-shaped sofa's long part is, seen from the front. */
export type Shape3D = { kind: string; color: string; wood: string; side: "left" | "right" };
/** A piece of furniture, an appliance or anything else we're buying for the home. */
export type Product = {
  id: string; name: string; kind: string; roomId?: string; status: ProductStatus; necessity?: "need" | "nice";
  brand?: string; model?: string; supplier?: string; link?: string;
  /** Price range seen while shopping around, and the price we actually pay (each, in S$). */
  priceLow?: number; priceHigh?: number; price?: number; qty?: number;
  /** Set only when the item goes in more than one room: how many in each ("" = whole home).
   *  roomId is then the first room and qty the total, so older readers still work. */
  rooms?: ProductPlace[];
    specs?: string; size?: string; /** Width × depth × height (mm) for the 3D view, when `size` doesn't say. */ dims?: { w: number; d: number; h: number };
  /** How its 3D model is built (src/shapes3d.ts). Set once it's been put in the 3D view, which then shows it even while considering. */ shape3d?: Shape3D; colour?: string; warranty?: string; deliveryOn?: string;
  /** Its own 3D model file (.glb) we uploaded: an image id. */ model3d?: string;
  dislikes?: string; notes?: string; images: string[];
  /** Types of this item to choose between (e.g. pedestal vs vanity basin), each with short pros and cons. */
  types?: ProductType[];
  /** Pros and cons that matter to us, as "type|+|text" or "type|-|text"; the rest are struck out. */
  typePicks?: string[];
  /** The Spend record made from this item, if any. */
  expenseId?: string; by?: string; createdAt: number;
};

export type CheckState = "open" | "yes" | "no";
/** One type to choose between under a checklist item, e.g. Ceiling fan under Fan. */
export type CheckOption = { id: string; name: string; state: CheckState; /** Ideas dragged onto this type. */ ideaIds?: string[] };
/** A question to talk through before deciding, with our answer and the type it points to. `key` ones matter most. */
export type CheckQuestion = { id: string; text: string; group?: string; hint?: string; key?: boolean; answer?: string; /** The multiple-choice answer picked, by its words in src/choices.ts; "" = unpicked. */ pick?: string; /** Set by hand, instead of what the pick points to: id of the option the answer leans towards. */ leanId?: string };
/** A decision point in a room's checklist (e.g. Fan): ticked means we'll have one and pick between its options; struck out means we won't. */
export type CheckItem = { id: string; roomId: string; title: string; state: CheckState; options: CheckOption[]; /** Ideas about the item as a whole. */ ideaIds?: string[]; /** Nested under another item (e.g. Sofa material under Sofa); "" or missing at the top. */ parentId?: string; notes?: string; /** Questions that help us decide. */ questions?: CheckQuestion[]; order: number; by?: string; createdAt: number };

/** A piece in a saved layout: where it stands on the plan (mm, its middle), how it's turned and its size; `off` when hidden. */
export type LayoutPiece = { k: string; label: string; cat: string; room: string; x: number; y: number; rot: number; w: number; d: number; h: number; off?: boolean; /** From the furniture library. */ lib?: string };
/** The whole flat's layout as saved from the 3D view. */
export type LayoutVersion = { id: string; createdAt: number; by?: string; note?: string; yardOpen: boolean; pieces: LayoutPiece[] };

export type Every = "always" | "daily" | "weekly" | "monthly" | "quarterly" | "halfyearly" | "yearly";
/** Maintenance is something to do again and again; prevention is a habit that stops trouble starting. */
export type MaintenanceKind = "maintenance" | "prevention";
/** Looking after the flat: `spots` are the places to highlight on the plan (keys of SPOTS in src/maintenance.ts). */
export type MaintenanceTask = {
  id: string; title: string; kind: MaintenanceKind; area: string; every: Every; notes?: string; spots: string[];
  /** Days it was last done, and the time before (to undo a tick), YYYY-MM-DD; "" for never. */ lastDone?: string; prevDone?: string;
  /** A task from the starting list that we took out. */ hidden?: boolean; by?: string; createdAt: number;
};

export type Collections = { rooms: Room[]; ideas: Idea[]; todos: Todo[]; expenses: Expense[]; renders: Render[]; inbox: InboxItem[]; contacts: Contact[]; designers: Designer[]; worries: Worry[]; products: Product[]; checklist: CheckItem[]; layouts: LayoutVersion[]; maintenance: MaintenanceTask[] };
export type CollectionName = keyof Collections;
export type AppState = Collections & { user: User; home: Home; ai: { ready: boolean; imageModel: string } };

export const COLLECTION_NAMES: CollectionName[] = ["rooms", "ideas", "todos", "expenses", "renders", "inbox", "contacts", "designers", "worries", "products", "checklist", "layouts", "maintenance"];
