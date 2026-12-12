import { useMemo, useState } from "react";
import { FEATURE_LOG, type Feature } from "../features";

/**
 * Settings → Feature Log: everything the app does, from src/data/features.json (also mirrored in FEATURES.md).
 * Static data bundled with the app; no network calls. Everyone who can sign in is an owner, so technical details are for all.
 */

const STATUS_LABEL: Record<Feature["status"], string> = { live: "Live", beta: "Beta", partial: "Partial", deprecated: "Deprecated", planned: "Planned" };
const LAYER_LABEL: Record<Feature["layer"], string> = { frontend: "Frontend", backend: "Backend", fullstack: "Full-stack", infra: "Infra", tooling: "Tooling" };
const AUDIENCE_LABEL: Record<Feature["audience"], string> = { user: "User", admin: "Admin", internal: "Internal", developer: "Developer" };
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });

function FeatureItem({ f }: { f: Feature }) {
  const [open, setOpen] = useState(false);
  const detailsId = `feat-${f.id}`;
  return (
    <li className="feat">
      <div className="feat-head">
        <b>{f.name}</b>
        <span className={`pill feat-${f.status}`}>{STATUS_LABEL[f.status]}</span>
        <span className="pill feat-tag">{AUDIENCE_LABEL[f.audience]} · {LAYER_LABEL[f.layer]}</span>
      </div>
      <p>{f.description}</p>
      {f.notes && <p className="muted feat-notes">{f.notes}</p>}
      <button type="button" className="link" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
        {open ? "Hide" : "Technical"} details
      </button>
      {open && (
        <dl className="feat-tech" id={detailsId}>
          <div><dt>Files</dt><dd>{f.files.map((p) => <code key={p}>{p}</code>)}</dd></div>
          {f.services?.length ? <div><dt>Services</dt><dd>{f.services.join(", ")}</dd></div> : null}
          {f.envVars?.length ? <div><dt>Env vars</dt><dd>{f.envVars.map((v) => <code key={v}>{v}</code>)}</dd></div> : null}
          {f.addedOn && <div><dt>Added</dt><dd>{fmtDate(f.addedOn)}</dd></div>}
          <div><dt>Id</dt><dd><code>{f.id}</code></dd></div>
        </dl>
      )}
    </li>
  );
}

export default function FeatureLog() {
  const log = FEATURE_LOG;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Feature["status"] | "">("");
  const [layer, setLayer] = useState<Feature["layer"] | "">("");
  const [openCats, setOpenCats] = useState<Set<string>>(() => new Set());
  const [showLog, setShowLog] = useState(false);

  const statuses = (Object.keys(STATUS_LABEL) as Feature["status"][]).filter((s) => log.features.some((f) => f.status === s));
  const layers = (Object.keys(LAYER_LABEL) as Feature["layer"][]).filter((l) => log.features.some((f) => f.layer === l));
  const q = query.trim().toLowerCase();
  const filtering = !!(q || status || layer);

  const groups = useMemo(() => {
    const shown = log.features.filter((f) =>
      (!status || f.status === status) && (!layer || f.layer === layer) &&
      (!q || f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)));
    return log.categories
      .map((c) => ({ category: c, items: shown.filter((f) => f.category === c) }))
      .filter((g) => g.items.length);
  }, [log, q, status, layer]);
  const shownCount = groups.reduce((n, g) => n + g.items.length, 0);

  const toggle = (c: string) => setOpenCats((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  return (
    <div className="card feature-log" id="feature-log">
      <div className="feat-top">
        <div>
          <h3>Feature Log</h3>
          <p className="muted">{log.app} · version {log.version} · updated {fmtDate(log.lastUpdated)} · {log.features.length} features</p>
        </div>
      </div>

      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search features…" aria-label="Search features" />
      <div className="chips feat-filters" role="group" aria-label="Filter by status">
        <button type="button" className={`chip${status === "" ? " on" : ""}`} aria-pressed={status === ""} onClick={() => setStatus("")}>Any status</button>
        {statuses.map((s) => (
          <button type="button" key={s} className={`chip${status === s ? " on" : ""}`} aria-pressed={status === s} onClick={() => setStatus(status === s ? "" : s)}>
            {STATUS_LABEL[s]}<span>{log.features.filter((f) => f.status === s).length}</span>
          </button>
        ))}
      </div>
      <div className="chips feat-filters" role="group" aria-label="Filter by layer">
        <button type="button" className={`chip${layer === "" ? " on" : ""}`} aria-pressed={layer === ""} onClick={() => setLayer("")}>Any layer</button>
        {layers.map((l) => (
          <button type="button" key={l} className={`chip${layer === l ? " on" : ""}`} aria-pressed={layer === l} onClick={() => setLayer(layer === l ? "" : l)}>
            {LAYER_LABEL[l]}<span>{log.features.filter((f) => f.layer === l).length}</span>
          </button>
        ))}
      </div>
      {filtering && <p className="muted feat-count" role="status">{shownCount} of {log.features.length} features match.</p>}

      {groups.length === 0 ? <p className="muted">No features match.</p> : (
        <div className="feat-groups">
          {groups.map(({ category, items }) => {
            // While searching or filtering, every matching group is open.
            const open = filtering || openCats.has(category);
            const id = `feat-cat-${log.categories.indexOf(category)}`;
            return (
              <section key={category} className="feat-group">
                <button type="button" className="feat-group-head" aria-expanded={open} aria-controls={id} onClick={() => toggle(category)}>
                  <span aria-hidden className="feat-caret">{open ? "▾" : "▸"}</span>
                  <span className="grow">{category}</span>
                  <span className="feat-n">{items.length}</span>
                </button>
                {open && <ul id={id} className="feat-list">{items.map((f) => <FeatureItem key={f.id} f={f} />)}</ul>}
              </section>
            );
          })}
        </div>
      )}

      <section className="feat-group">
        <button type="button" className="feat-group-head" aria-expanded={showLog} aria-controls="feat-changelog" onClick={() => setShowLog(!showLog)}>
          <span aria-hidden className="feat-caret">{showLog ? "▾" : "▸"}</span>
          <span className="grow">Changelog</span>
          <span className="feat-n">{log.changelog.length}</span>
        </button>
        {showLog && (
          <ul id="feat-changelog" className="feat-changelog">
            {log.changelog.map((c, i) => <li key={i}><time dateTime={c.date}>{fmtDate(c.date)}</time><span>{c.summary}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
