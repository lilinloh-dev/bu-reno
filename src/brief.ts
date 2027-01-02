import type { BriefFact, BriefItem, BriefKind, Home } from "./types";

/** What a line of our brief can be, in the order they're listed. Same keys as the connector (server/lib/tools.mts). */
export const BRIEF_KINDS: Record<BriefKind, string> = { need: "Need", want: "Want", open: "Undecided", avoid: "Don't want", info: "Note" };

/** The summary to start from, for us to fill in. The first change saves it in the home details. */
const START: BriefFact[] = [{ id: "f1", k: "Budget", v: "", private: true }, { id: "f2", k: "Theme", v: "" }, { id: "f3", k: "Kids", v: "" }, { id: "f4", k: "Stay duration", v: "" }];
export const briefSummary = (home: Pick<Home, "briefSummary">): BriefFact[] => home.briefSummary || START;

/** The sections, in the order they first appear. */
export const briefGroups = (list: BriefItem[]) => [...new Set(list.map((x) => x.group))];

/** The brief as plain text for WhatsApp or email, summary first. Private lines stay out unless asked for. */
export function briefText(list: BriefItem[], withPrivate = false, facts: BriefFact[] = []): string {
  const out = list.filter((x) => withPrivate || !x.private);
  const top = facts.filter((f) => f.v && (withPrivate || !f.private)).map((f) => `- ${f.k}: ${f.v}${f.note ? ` (${f.note})` : ""}`);
  return [...(top.length ? [["SUMMARY", ...top].join("\n")] : []), ...briefGroups(out).map((g) => [
    g.toUpperCase(),
    ...(Object.keys(BRIEF_KINDS) as BriefKind[]).flatMap((k) => out.filter((x) => x.group === g && x.kind === k).map((x) => (k === "info" ? `- ${x.text}` : `- ${BRIEF_KINDS[k]}: ${x.text}`))),
  ].join("\n"))].join("\n\n");
}
