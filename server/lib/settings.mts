import { env } from "cloudflare:workers";

/** A setting from the Worker's Variables and Secrets (or .dev.vars locally). */
export const setting = (k: string): string => {
  const v = (env as unknown as Record<string, unknown>)[k];
  return typeof v === "string" ? v : "";
};
