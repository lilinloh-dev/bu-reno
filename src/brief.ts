import type { BriefItem, BriefKind } from "./types";

/** What a line of our brief can be, in the order they're listed. Same keys as the connector (server/lib/tools.mts). */
export const BRIEF_KINDS: Record<BriefKind, string> = { need: "Need", want: "Want", open: "Undecided", avoid: "Don't want", info: "Note" };

/** The sections, in the order they first appear. */
export const briefGroups = (list: BriefItem[]) => [...new Set(list.map((x) => x.group))];

/** The brief as plain text for WhatsApp or email. Private lines stay out unless asked for. */
export function briefText(list: BriefItem[], withPrivate = false): string {
  const out = list.filter((x) => withPrivate || !x.private);
  return briefGroups(out).map((g) => [
    g.toUpperCase(),
    ...(Object.keys(BRIEF_KINDS) as BriefKind[]).flatMap((k) => out.filter((x) => x.group === g && x.kind === k).map((x) => (k === "info" ? `- ${x.text}` : `- ${BRIEF_KINDS[k]}: ${x.text}`))),
  ].join("\n")).join("\n\n");
}
