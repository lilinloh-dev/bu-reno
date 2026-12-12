import data from "./data/features.json";

/** One entry of the Feature Log. The data lives in src/data/features.json (also the source of FEATURES.md). */
export type Feature = {
  id: string;
  name: string;
  category: string;
  description: string;
  audience: "user" | "admin" | "internal" | "developer";
  status: "live" | "beta" | "partial" | "deprecated" | "planned";
  layer: "frontend" | "backend" | "fullstack" | "infra" | "tooling";
  files: string[];
  services?: string[];
  envVars?: string[];
  addedOn?: string;
  notes?: string;
};

export type FeatureLog = {
  app: string;
  version: string;
  lastUpdated: string;
  stack: Record<string, string>;
  /** Category order for display. */
  categories: string[];
  features: Feature[];
  changelog: { date: string; summary: string }[];
};

export const FEATURE_LOG = data as FeatureLog;
