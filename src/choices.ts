import type { CheckItem, CheckOption, CheckQuestion } from "./types";
import { questionsFor } from "./checklist";

/**
 * Multiple-choice answers to the checklist's starting questions, and the types each one points to (or away from).
 * Worked out by these rules in the app, without AI. They go by the question's text, so a reworded question falls back
 * to an answer in our own words. No DOM or React here: the Worker imports this file.
 */
/** Types by name: above 0 = points to it, below 0 = against it; 2 = strongly. Empty = doesn't favour any. */
export type Choice = { label: string; to: Record<string, number> };
const c = (label: string, to: Record<string, number> = {}): Choice => ({ label, to });

const CHOICES: Record<string, Choice[]> = {
  // Hob
  "Do we want wok hei or to toss a wok?": [c("Yes, often", { Gas: 2, "Hybrid (gas + induction)": 1, Induction: -2, Ceramic: -2 }), c("Sometimes", { "Hybrid (gas + induction)": 2, Gas: 1 }), c("No, wok stays down", { Induction: 1 })],
  "Do we use claypots, copper or round-bottomed woks?": [c("Yes, often", { Gas: 2, "Hybrid (gas + induction)": 1, Induction: -2 }), c("Now and then", { "Hybrid (gas + induction)": 2, Gas: 1 }), c("No, or happy to replace them", { Induction: 1 })],
  "Who else will cook here?": [c("Just us", { Induction: 1 }), c("Parents or helper, fine with touch controls", { Induction: 1 }), c("Parents or helper, prefer knobs and flame", { Gas: 2, "Hybrid (gas + induction)": 1 })],
  "How many pots do we run at once?": [c("1 or 2", { "2 burners": 2, Induction: 1 }), c("3 or more, now and then", { "3 burners": 2 }), c("3 or more on high, often", { "3 burners": 2, Gas: 1 })],
  "What are the 5 dishes we cook most?": [c("Mostly soups, steaming, boiling", { Induction: 1 }), c("Mostly pan-fry, steak, eggs", { Induction: 1 }), c("Mostly high-heat stir-fry", { Gas: 2 }), c("A real mix", { "Hybrid (gas + induction)": 1 })],
  "Who wipes the stove, and how much do we hate it?": [c("We hate it", { Induction: 2, Ceramic: 1, Gas: -1 }), c("It's okay", { Induction: 1 }), c("Don't mind scrubbing")],
  "How much does heat bother us?": [c("A lot", { Induction: 2, Gas: -1 }), c("A little", { Induction: 1 }), c("Not at all")],
  "Do we walk away while cooking, or expect kids soon?": [c("Yes", { Induction: 2, Gas: -1 }), c("Maybe later", { Induction: 1 }), c("No")],
  "Would losing the stove in a power cut bother us?": [c("Yes", { Gas: 1, "Hybrid (gas + induction)": 1 }), c("No")],
  "Are we getting a gas heater or dryer anyway?": [c("Yes", { Gas: 1, "Hybrid (gas + induction)": 1 }), c("No", { Induction: 2 }), c("Not decided")],
  "Can our electrical supply handle it?": [c("Yes, confirmed", { Induction: 1 }), c("No, or costly to upgrade", { Gas: 2, Induction: -2, "Hybrid (gas + induction)": -1 }), c("Haven't asked yet")],
  // Countertop
  "Do we put hot pots straight on the counter?": [c("Yes", { "Sintered stone": 2, "Porcelain slab": 2, Granite: 1, "Stainless steel": 1, Quartz: -2, "Solid surface": -1, "Compact laminate": -1 }), c("Sometimes", { "Sintered stone": 1, "Porcelain slab": 1, Granite: 1, Quartz: -1 }), c("No, always a trivet", { Quartz: 1 })],
  "Do we cook with turmeric, soy sauce or curry a lot?": [c("Yes", { "Sintered stone": 2, Quartz: 1, "Porcelain slab": 1, Marble: -2, "Butcher block (wood)": -2 }), c("Sometimes", { "Sintered stone": 1, Quartz: 1, Marble: -1 }), c("Rarely")],
  "How much clear prep space do we need?": [c("A lot"), c("A normal amount"), c("Very little")],
  "Would small chips or scratches bother us?": [c("Scratches would", { "Sintered stone": 2, "Porcelain slab": 1, "Solid surface": -1 }), c("Chips would", { "Solid surface": 1, "Sintered stone": -1, "Porcelain slab": -1 }), c("I want to sand them out", { "Solid surface": 2, "Butcher block (wood)": 1 }), c("Neither")],
  "Do visible joints bother us?": [c("Yes", { "Solid surface": 2 }), c("A little", { "Solid surface": 1 }), c("No")],
  "Light or dark, matte or glossy?": [c("Light, matte", { "Sintered stone": 1 }), c("Light, glossy", { Quartz: 1 }), c("Dark, matte", { "Sintered stone": 1 }), c("Dark, glossy", { Granite: 1 })],
  "What does the full price include?": [c("Checked, all included"), c("Checked, there are extras"), c("Haven't asked yet")],
  "Do we want the backsplash or an island in the same slab?": [c("Yes, both or either", { "Sintered stone": 1, "Porcelain slab": 1, Quartz: 1 }), c("No"), c("Not decided")],
  // Hood
  "How often do we fry, sear or stir-fry?": [c("Most days", { "Chimney hood": 2, Downdraft: -2 }), c("A few times a week", { "Chimney hood": 1 }), c("Rarely", { "Slimline hood": 1, "Built-in / integrated": 1 })],
  "Can the hood vent outside?": [c("Yes", { "Chimney hood": 1 }), c("No, recirculating only", { "Slimline hood": 1, "Built-in / integrated": 1 }), c("Haven't asked yet")],
  "Is the hood at least as wide as our hob?": [c("Yes"), c("No, need a wider one"), c("Hob not chosen", { "Hob + hood combo": 1 })],
  "How much noise can we live with?": [c("Must be quiet"), c("Some is fine"), c("Don't mind", { "Chimney hood": 1 })],
  "Who cleans the filters, and how often?": [c("Us, every few weeks"), c("Us, but it must be easy", { "Slimline hood": 1 }), c("We'd forget", { "Chimney hood": 1, "Built-in / integrated": -1 })],
  "Will either of us bump our head on it?": [c("Yes, likely", { "Slimline hood": 2, "Built-in / integrated": 1, "Chimney hood": -1 }), c("No"), c("Haven't tried one")],
  "Do we want cabinets around it or a hood that stands out?": [c("Hidden in cabinets", { "Built-in / integrated": 2, "Slimline hood": 1, "Chimney hood": -1 }), c("Stands out", { "Chimney hood": 2 }), c("Don't mind")],
  "Have we picked the hob first?": [c("Yes"), c("No, we'd buy both together", { "Hob + hood combo": 2 }), c("Not yet")],
  // Fridge
  "How often do we buy groceries, and how much at a time?": [c("Big weekly shop", { "Side-by-side": 1, "French door": 1, "Multi-door": 1 }), c("Top up every few days", { "Bottom freezer": 1, "Top freezer": 1 }), c("Bulk, once or twice a month", { "Side-by-side": 2 })],
  "Do we use the freezer or the fridge section more?": [c("Freezer", { "Side-by-side": 2 }), c("Fridge", { "French door": 1, "Bottom freezer": 1 }), c("About the same", { "Multi-door": 1, "Side-by-side": 1 })],
  "Do we need to fit wide things?": [c("Yes", { "French door": 2, "Multi-door": 2, "Side-by-side": -2 }), c("Sometimes", { "French door": 1, "Multi-door": 1, "Side-by-side": -1 }), c("No")],
  "Will it fit the space with the doors fully open?": [c("Yes, measured"), c("Tight, need narrow doors", { "Side-by-side": 1, "French door": 1, "Single door": -1 }), c("Haven't measured yet")],
  "Can it get into the flat?": [c("Yes, measured"), c("No, need a smaller one", { "Bottom freezer": 1, "Top freezer": 1, "Side-by-side": -1 }), c("Haven't measured yet")],
  "Do we really want a water or ice dispenser?": [c("Yes", { "Fridge with water / ice dispenser": 2 }), c("Nice to have", { "Fridge with water / ice dispenser": 1 }), c("No", { "Fridge with water / ice dispenser": -2 })],
  "What will it cost to run and repair?": [c("Keep it low", { "Top freezer": 1, "Bottom freezer": 1, "Built-in / integrated": -1 }), c("Will pay more for features"), c("Haven't compared yet")],
  "Freestanding or built into the cabinets?": [c("Freestanding", { "Built-in / integrated": -2 }), c("Built in", { "Built-in / integrated": 2 }), c("Don't mind")],
  // Sink
  "What's the biggest thing we wash?": [c("Wok, stockpot or oven tray", { "Undermount single bowl": 2, "Workstation sink": 1, "Undermount double bowl": -1 }), c("Normal pots and pans", { "Undermount single bowl": 1, "Bowl and a half": 1 }), c("Mostly plates and cups", { "Undermount double bowl": 1 })],
  "Will we have a dishwasher?": [c("Yes", { "Undermount single bowl": 1 }), c("No, wash by hand", { "Bowl and a half": 1, "Undermount double bowl": 1 }), c("Not decided")],
  "Where do wet dishes go?": [c("Over the sink", { "Workstation sink": 2 }), c("In a cabinet"), c("On the counter")],
  "How easy should it be to wipe down?": [c("As easy as possible", { "Undermount single bowl": 1, "Workstation sink": 1, "Top-mount": -1 }), c("Easier to replace matters more", { "Top-mount": 2 }), c("Don't mind")],
  "Would scratches, water marks or noise bother us?": [c("Yes, marks and scratches", { "Granite composite": 2, "Stainless steel": -1 }), c("Chips or stains would", { "Stainless steel": 2, "Ceramic / fireclay": -1 }), c("No", { "Stainless steel": 1 })],
  "Is the depth comfortable for both of us?": [c("Yes, tried it"), c("No"), c("Haven't tried yet")],
  "What has to fit under the sink?": [c("Filter, bin and more"), c("Just one thing"), c("Nothing much")],
  "Does it suit our countertop and tap?": [c("Yes, top can take an undermount", { "Undermount single bowl": 1 }), c("No, the top can't be cut that way", { "Top-mount": 2, "Undermount single bowl": -2, "Undermount double bowl": -2 }), c("Top not chosen yet")],
  // Cabinets
  "What do we need to store, and where will we use it?": [c("A lot, listed"), c("Not much, listed", { "Open shelves": 1 }), c("Haven't listed it yet")],
  "Drawers or doors for the bottom cabinets?": [c("Mostly drawers"), c("Mostly doors"), c("A mix")],
  "Which appliances stay out, and which are hidden?": [c("Hide them all", { "Open shelves": -1 }), c("Keep the daily ones out"), c("Most stay out", { "Open shelves": 1 })],
  "How much wiping will we do?": [c("As little as possible", { Laminate: 2, "Lacquer / spray paint": -1, "Glass doors": -1, "Open shelves": -2 }), c("A weekly wipe", { Laminate: 1 }), c("Don't mind", { "Lacquer / spray paint": 1, "Glass doors": 1 })],
  "Can both of us reach the top cabinets?": [c("Yes"), c("Only with a stool"), c("One of us can't", { "Open shelves": 1 })],
  "Handles or handleless?": [c("Handles", { "Handleless (J-pull / push)": -2 }), c("Handleless", { "Handleless (J-pull / push)": 2 }), c("Don't mind")],
  "What are the boxes, hinges and runners made of?": [c("Checked, happy with it"), c("Worried about moisture", { Aluminium: 2, Melamine: -1 }), c("Haven't asked yet")],
  "Where do we want to spend more?": [c("Nowhere, keep it value", { Laminate: 2, Melamine: 1, "Lacquer / spray paint": -1, "Wood veneer": -1 }), c("The doors we see", { "Two-tone (top / bottom)": 1, "Lacquer / spray paint": 1, "Wood veneer": 1 }), c("Hinges and drawers", { Laminate: 1 })],
  "Are the hob, hood, oven, fridge and sink chosen?": [c("Yes, all"), c("Some"), c("None yet")],
};
const key = (t: string) => t.trim().toLowerCase();
const BY_TEXT = new Map(Object.entries(CHOICES).map(([text, list]) => [key(text), list]));
export const choicesFor = (q: Pick<CheckQuestion, "text">): Choice[] => BY_TEXT.get(key(q.text)) ?? [];

/** The choice picked, or the one a short typed answer ("No") plainly means. */
export function choiceOf(q: CheckQuestion): Choice | undefined {
  const list = choicesFor(q);
  if (q.pick !== undefined) return list.find((x) => x.label === q.pick);
  const typed = key(q.answer ?? "").replace(/[.!]+$/, "");
  const same = typed && list.filter((x) => key(x.label) === typed || (/^(yes|no)$/.test(typed) && key(x.label).split(/[\s,]/)[0] === typed));
  return same && same.length === 1 ? same[0] : undefined;
}
export const isAnswered = (q: CheckQuestion) => !!(q.answer?.trim() || q.leanId || choiceOf(q));

/** How much an answer says for and against each type: the one we set ourselves, or worked out from the choice. Struck-out types are left out. */
export function pointsOf(q: CheckQuestion, options: CheckOption[]): { option: CheckOption; n: number }[] {
  const set = options.find((o) => o.id === q.leanId);
  if (set) return set.state === "no" ? [] : [{ option: set, n: 2 }];
  const to = choiceOf(q)?.to ?? {}, by = new Map(Object.entries(to).map(([name, n]) => [key(name), n]));
  return options.filter((o) => o.state !== "no" && by.has(key(o.name))).map((option) => ({ option, n: by.get(key(option.name))! })).sort((a, b) => b.n - a.n);
}

/** Types that are a separate decision from the rest of their item, so they aren't ranked against them. */
const APART: [RegExp, string][] = [[/^\d burners?$/i, "Size"], [/^handleless/i, "Handles"], [/^two-tone/i, "Colours"], [/^open shelves/i, "Open shelves"], [/dispenser$/i, "Dispenser"], [/^(granite composite|stainless steel|ceramic \/ fireclay)$/i, "Material"]];
export type Verdict = { about: string; ranked: { option: CheckOption; score: number; why: string[]; against: string[] }[]; tie: boolean };
/** What our answers point to overall, best first; answers to the starred questions count double. */
export function verdicts(item: Pick<CheckItem, "title" | "questions" | "options">): Verdict[] {
  const sums = new Map<string, Verdict["ranked"][number]>();
  for (const q of questionsFor(item)) for (const { option, n } of pointsOf(q, item.options)) {
    const s = sums.get(option.id) ?? { option, score: 0, why: [], against: [] };
    s.score += n * (q.key ? 2 : 1);
    (n > 0 ? s.why : s.against).push(q.text);
    sums.set(option.id, s);
  }
  const groups = new Map<string, Verdict["ranked"]>(), sink = /sink/i.test(item.title);
  for (const s of sums.values()) {
    const about = APART.find(([re, name]) => re.test(s.option.name) && (name !== "Material" || sink))?.[1] ?? "";
    groups.set(about, [...(groups.get(about) ?? []), s]);
  }
  return [...groups].map(([about, all]) => {
    const ranked = all.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
    return { about, ranked, tie: ranked.length > 1 && ranked[0].score === ranked[1].score };
  }).filter((v) => v.ranked.length).sort((a, b) => (a.about ? 1 : 0) - (b.about ? 1 : 0));
}
