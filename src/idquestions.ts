import type { Home, IdQuestion } from "./types";

/** The list to start from. It shows until we change it; the first change saves the whole list in the home details. */
const START: [group: string, questions: string[]][] = [
  ["Their team & service", [
    "Who designs, and who manages the site day to day?",
    "What's your HDB licence number, and are you CaseTrust accredited?",
    "Can we call 2 past clients?",
  ]],
  ["Price & contract", [
    "Is there a design or 3D fee, and is it refunded if we sign?",
    "Is the quote itemised, and what's excluded (aircon, lights, permits, disposal, cleaning)?",
    "How are changes (variation orders) priced?",
    "What are the payment stages?",
    "What's the warranty on carpentry and workmanship?",
    "What's the timeline for a PPVC BTO, and what if it runs late?",
  ]],
  ["Outside contractors", [
    "If we have a separate contractor for the gas heater, will you liaise with them for us?",
    "Is there a coordination fee?",
    "Who schedules them around your works, and who fixes it if something clashes or gets damaged?",
    "Can we use our own contractor, or must we use yours?",
  ]],
  ["Water heater", [
    "Can you quote both: one gas heater, and an electric instant heater in each bathroom?",
    "Is there a gas point already, and what's the full cost of gas piping and hot water pipes?",
    "Where would a gas heater go, which pipes will show, and can they be boxed in?",
    "Can one gas heater run two showers at the same time?",
    "What's the highest heater power each bathroom's wiring can take, and what would an upgrade cost?",
    "Can the heater switch go outside the bathroom?",
  ]],
  ["Induction stove", [
    "Does the hob need its own circuit?",
    "Can our electrical supply run it with the oven, aircon and two instant heaters?",
  ]],
  ["Steigen laundry rack", [
    "Is there a ceiling power point where it will go?",
    "Can the ceiling hold it with a full load of wet laundry?",
    "When lowered, does it clear the washer, windows and cabinets?",
    "Will a gas heater's exhaust be clear of the clothes?",
    "Can we add a spare power point for a dryer later?",
  ]],
];

/** Questions to ask every ID we meet, in order. */
export const idQuestions = (home: Pick<Home, "idQuestions">): IdQuestion[] =>
  home.idQuestions || START.flatMap(([group, qs], g) => qs.map((text, i) => ({ id: `q${g + 1}-${i + 1}`, group, text })));
