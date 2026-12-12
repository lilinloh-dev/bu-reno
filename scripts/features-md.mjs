// Checks src/data/features.json, keeps it sorted, and writes FEATURES.md from it.
// Usage: npm run features:md          (fix order + write FEATURES.md)
//        npm run features:md -- --check (fail if anything is out of date; writes nothing)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = join(root, "src/data/features.json");
const mdPath = join(root, "FEATURES.md");
const check = process.argv.includes("--check");

const raw = readFileSync(dataPath, "utf8");
const log = JSON.parse(raw);
const problems = [];

const STATUSES = ["live", "beta", "partial", "deprecated", "planned"];
const AUDIENCES = ["user", "admin", "internal", "developer"];
const LAYERS = ["frontend", "backend", "fullstack", "infra", "tooling"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Values that look like keys or tokens: long unbroken runs, known key prefixes, or NAME=value pairs.
const SECRETISH = /(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|\b[A-Za-z0-9+/_-]{40,}\b|\b[A-Z][A-Z0-9_]{2,}=\S+)/;

const ids = new Set();
for (const f of log.features) {
  const where = `feature "${f.id}"`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id || "")) problems.push(`${where}: id must be kebab-case`);
  if (ids.has(f.id)) problems.push(`${where}: duplicate id`);
  ids.add(f.id);
  if (!f.name || !f.description) problems.push(`${where}: needs a name and description`);
  if (!log.categories.includes(f.category)) problems.push(`${where}: unknown category "${f.category}"`);
  if (!STATUSES.includes(f.status)) problems.push(`${where}: bad status "${f.status}"`);
  if (!AUDIENCES.includes(f.audience)) problems.push(`${where}: bad audience "${f.audience}"`);
  if (!LAYERS.includes(f.layer)) problems.push(`${where}: bad layer "${f.layer}"`);
  if (f.addedOn && !DATE.test(f.addedOn)) problems.push(`${where}: addedOn must be YYYY-MM-DD`);
  if (!Array.isArray(f.files) || !f.files.length) problems.push(`${where}: needs at least one file`);
  for (const p of f.files || []) if (!existsSync(join(root, p))) problems.push(`${where}: file not found: ${p}`);
  for (const v of f.envVars || []) if (!/^[A-Z][A-Z0-9_]*$/.test(v)) problems.push(`${where}: envVars holds names only, got "${v}"`);
}
for (const c of log.changelog) if (!DATE.test(c.date)) problems.push(`changelog: bad date "${c.date}"`);
if (!DATE.test(log.lastUpdated)) problems.push("lastUpdated must be YYYY-MM-DD");
if (SECRETISH.test(raw)) problems.push(`something that looks like a secret value: ${raw.match(SECRETISH)[0].slice(0, 12)}…`);

if (problems.length) {
  console.error(`features.json has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

// Sorted by category (in the order of `categories`), then by name.
const sorted = [...log.features].sort((a, b) =>
  log.categories.indexOf(a.category) - log.categories.indexOf(b.category) || a.name.localeCompare(b.name, "en"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const fixed = { ...log, version: pkg.version || log.version, features: sorted };
const json = JSON.stringify(fixed, null, 2) + "\n";

const code = (s) => `\`${s}\``;
const lines = [
  `# ${fixed.app} — Feature Log`,
  `Version ${fixed.version} · Last updated ${fixed.lastUpdated}`,
  "",
  "<!-- Generated from src/data/features.json by `npm run features:md`. Edit the JSON, not this file. -->",
  "",
  "## Stack",
  ...Object.entries(fixed.stack).map(([k, v]) => `- ${k}: ${v}`),
  "",
  "## Summary",
  "| Category | Count | Live | Partial/Planned |",
  "|---|---|---|---|",
];
const used = fixed.categories.filter((c) => sorted.some((f) => f.category === c));
for (const c of used) {
  const fs = sorted.filter((f) => f.category === c);
  lines.push(`| ${c} | ${fs.length} | ${fs.filter((f) => f.status === "live").length} | ${fs.filter((f) => f.status === "partial" || f.status === "planned").length} |`);
}
lines.push(`| **Total** | **${sorted.length}** | **${sorted.filter((f) => f.status === "live").length}** | **${sorted.filter((f) => f.status === "partial" || f.status === "planned").length}** |`, "");
for (const c of used) {
  lines.push(`## ${c}`);
  for (const f of sorted.filter((x) => x.category === c)) {
    lines.push(`- **${f.name}** (${code(f.status)}, ${f.audience}) — ${f.description}${f.notes ? ` _${f.notes}_` : ""}`);
    const meta = [`Files: ${f.files.map(code).join(", ")}`];
    if (f.services?.length) meta.push(`Services: ${f.services.join(", ")}`);
    if (f.envVars?.length) meta.push(`Env: ${f.envVars.map(code).join(", ")}`);
    if (f.addedOn) meta.push(`Added ${f.addedOn}`);
    lines.push(`  ${meta.join(" · ")}`);
  }
  lines.push("");
}
lines.push("## Changelog", ...fixed.changelog.map((c) => `- ${c.date} — ${c.summary}`), "");
const md = lines.join("\n");

if (check) {
  const stale = [];
  if (json !== raw) stale.push("src/data/features.json is not sorted or its version is out of date");
  if (!existsSync(mdPath) || readFileSync(mdPath, "utf8") !== md) stale.push("FEATURES.md is out of date");
  if (stale.length) {
    console.error(`${stale.join("\n")}\nRun: npm run features:md`);
    process.exit(1);
  }
  console.log(`Feature log OK: ${sorted.length} features.`);
} else {
  if (json !== raw) writeFileSync(dataPath, json);
  writeFileSync(mdPath, md);
  console.log(`Wrote FEATURES.md: ${sorted.length} features in ${used.length} categories.`);
}
