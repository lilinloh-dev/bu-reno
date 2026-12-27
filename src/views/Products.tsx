import { Fragment, lazy, Suspense, useMemo, useState } from "react";
import { api, imgUrl, load, money, remove, reportError, save, uid, useApp } from "../store";
import type { Expense, Product, ProductPlace, ProductStatus, ProductType } from "../types";
import { confirmDelete, Empty, Field, Images, Lightbox, Modal } from "../ui";

const AddFurniture = lazy(() => import("./AddFurniture"));
const Room3D = lazy(() => import("./Room3D"));
/** Furniture from a shop's page (or this item) into the 3D view, which then opens on it. */
function In3D({ product, room, onClose }: { product?: Product; room?: string; onClose: () => void }) {
  const [at, setAt] = useState<{ room: string; key: string } | null>(null);
  return (
    <Suspense fallback={null}>
      {at ? <Room3D roomId={at.room} piece={at.key} onClose={onClose} /> : <AddFurniture product={product} room={room} onClose={onClose} onPlaced={(r, key) => setAt({ room: r, key })} />}
    </Suspense>
  );
}

export const PRODUCT_STATUS: Record<ProductStatus, string> = {
  considering: "Considering", decided: "Decided", ordered: "Ordered", delivered: "Delivered", dropped: "Dropped",
};
const STATUS_ORDER: ProductStatus[] = ["decided", "ordered", "delivered", "considering", "dropped"];
export const KINDS = ["Furniture", "Appliance", "Lighting", "Electronics", "Soft furnishing", "Decor", "Other"];
const ICON: Record<string, string> = { Furniture: "🛋", Appliance: "🔌", Lighting: "💡", Electronics: "📶", "Soft furnishing": "🛏", Decor: "🖼", Other: "📦" };
/** Spend category for each kind, when an item is added to spending. */
const SPEND_CATEGORY: Record<string, string> = { Furniture: "Furniture", Appliance: "Appliances", Lighting: "Lighting", Electronics: "Smart home", "Soft furnishing": "Furniture", Decor: "Furniture" };

const isBought = (p: Product) => p.status === "ordered" || p.status === "delivered";
const isChosen = (p: Product) => p.status === "decided" || isBought(p);
const qty = (p: Product) => Math.max(1, p.qty || 1);
/** Where the item goes and how many in each room ("" = whole home). */
export const places = (p: Product): ProductPlace[] => (p.rooms?.length ? p.rooms : [{ roomId: p.roomId || "", qty: qty(p) }]);
export const inRoom = (p: Product, roomId: string) => places(p).some((x) => (x.roomId || "home") === roomId);
/** "Living / Dining × 1 · Bedroom × 1", or just the room name when it's in one room. */
const placeText = (p: Product, roomName: (id?: string) => string) => {
  const ps = places(p);
  return ps.length > 1 ? ps.map((x) => `${roomName(x.roomId || undefined)} × ${x.qty}`).join(" · ") : roomName(p.roomId);
};
/** Best guess at what an item costs in total: the actual price, else the top of the range. */
export const cost = (p: Product) => (p.price ?? p.priceHigh ?? p.priceLow ?? 0) * qty(p);
export const specLines = (s?: string) => (s || "").split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
const day = (d?: string) => (d ? new Date(d).toLocaleDateString("en-SG", { day: "numeric", month: "short" }) : "");
export const href = (l: string) => (/^https?:/.test(l) ? l : `https://${l}`);

export function PriceText({ p }: { p: Product }) {
  const n = qty(p);
  const each = n > 1 ? <small> · {n} × {money(p.price ?? p.priceHigh ?? p.priceLow ?? 0)}</small> : null;
  if (p.price) return <span className="buy-price"><b>{money(p.price * n)}</b>{each}</span>;
  if (p.priceLow || p.priceHigh) {
    const lo = p.priceLow ?? p.priceHigh!, hi = p.priceHigh ?? p.priceLow!;
    return <span className="buy-price">{lo === hi ? money(lo * n) : `${money(lo * n)} – ${money(hi * n)}`} <small>est.{n > 1 ? ` for ${n}` : ""}</small></span>;
  }
  return <span className="buy-price muted"><small>No price yet</small></span>;
}

export const blankProduct = (status: ProductStatus = "decided"): Product => ({ id: uid(), name: "", kind: "Furniture", status, images: [], createdAt: Date.now() });

const numOrUndef = (s: string, label: string) => {
  const t = s.replace(/[,$\s]/g, "").replace(/^S/i, "");
  if (!t) return undefined;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} should be a number`);
  return n;
};

export function ProductForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const { products, rooms, expenses, user } = useApp();
  const isNew = !products.some((x) => x.id === product.id);
  const [d, setD] = useState<Product>({ ...product, images: product.images || [] });
  const [nums, setNums] = useState({
    priceLow: product.priceLow != null ? String(product.priceLow) : "",
    priceHigh: product.priceHigh != null ? String(product.priceHigh) : "",
    price: product.price != null ? String(product.price) : "",
  });
  const [where, setWhere] = useState(() => places(product).map((x) => ({ roomId: x.roomId, qty: x.qty > 1 || product.rooms?.length ? String(x.qty) : "" })));
  const setPlace = (i: number, p: Partial<{ roomId: string; qty: string }>) => setWhere((w) => w.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const placeTotal = where.reduce((s, x) => s + Math.max(1, Math.round(Number(x.qty) || 1)), 0);
  const up = (p: Partial<Product>) => setD((x) => ({ ...x, ...p }));
  const linked = d.expenseId ? expenses.find((e) => e.id === d.expenseId) : undefined;

  const build = (): Product | null => {
    if (!d.name.trim()) { reportError("What is it? Add a name"); return null; }
    try {
      const ps = where.map((x) => ({ roomId: x.roomId, qty: Math.max(1, Math.round(numOrUndef(x.qty, "Quantity") || 1)) }));
      if (new Set(ps.map((x) => x.roomId)).size < ps.length) throw new Error("Each room only once: add to its quantity instead");
      const total = ps.reduce((s, x) => s + x.qty, 0);
      return {
        ...d, name: d.name.trim(), by: d.by || user.name,
        priceLow: numOrUndef(nums.priceLow, "Lowest price"), priceHigh: numOrUndef(nums.priceHigh, "Highest price"),
        price: numOrUndef(nums.price, "Actual price"),
        roomId: ps[0].roomId || undefined, qty: total > 1 ? total : undefined, rooms: ps.length > 1 ? ps : undefined,
      };
    } catch (e) {
      reportError((e as Error).message);
      return null;
    }
  };
  // Saves merge, so a cleared field is sent as null to clear it on the server too.
  const store = (p: Product) => save("products", Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === undefined || v === "" ? null : v])) as unknown as Product);
  const toExpense = (p: Product, base?: Expense): Expense => ({
    ...(base || { id: uid(), paid: 0, date: new Date().toLocaleDateString("en-CA"), paidBy: user.name, createdAt: Date.now() }),
    item: p.qty && p.qty > 1 ? `${p.name} × ${p.qty}` : p.name,
    category: base?.category || SPEND_CATEGORY[p.kind] || "Other",
    roomId: p.roomId, vendor: p.supplier || base?.vendor, amount: (p.price || 0) * qty(p),
  });

  const submit = () => {
    const p = build();
    if (!p) return;
    // Keep the linked spending record's amount in step with the price paid.
    if (linked && p.price) save("expenses", toExpense(p, linked));
    store(linked || !p.expenseId ? p : { ...p, expenseId: undefined });
    onClose();
  };
  const addToSpend = () => {
    const p = build();
    if (!p) return;
    if (!p.price) return reportError("Add the actual price first");
    const e = toExpense(p);
    save("expenses", e);
    store({ ...p, expenseId: e.id, status: p.status === "considering" ? "decided" : p.status });
    onClose();
  };

  return (
    <Modal wide title={isNew ? "Add an item" : d.name || "Edit item"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={() => { if (confirmDelete(`"${d.name}"`)) { remove("products", d.id); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <Field label="Photos"><Images ids={d.images} onChange={(images) => up({ images })} size={88} /></Field>
      <div className="row">
        <Field label="Item"><input autoFocus={isNew} value={d.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. 3-seater sofa, Fridge" /></Field>
        <Field label="Type"><select value={d.kind} onChange={(e) => up({ kind: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Status"><select value={d.status} onChange={(e) => up({ status: e.target.value as ProductStatus })}>{Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Need it?"><select value={d.necessity || ""} onChange={(e) => up({ necessity: (e.target.value || undefined) as Product["necessity"] })}><option value="">—</option><option value="need">Necessity</option><option value="nice">Optional</option></select></Field>
      </div>
      <div className="buy-places" role="group" aria-label="Rooms and quantity">
      <div className="row buy-place-head"><span>Room</span><span>Quantity</span></div>
      {where.map((x, i) => (
        <div className="row buy-place" key={i}>
          <select aria-label={`Room ${i + 1}`} value={x.roomId} onChange={(e) => setPlace(i, { roomId: e.target.value })}><option value="">Whole home</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <div className="buy-place-qty">
            <input aria-label={`Quantity in room ${i + 1}`} inputMode="numeric" value={x.qty} onChange={(e) => setPlace(i, { qty: e.target.value })} placeholder="1" />
            {where.length > 1 && <button type="button" className="ghost" aria-label="Remove this room" onClick={() => setWhere((w) => w.filter((_, j) => j !== i))}>×</button>}
          </div>
        </div>
      ))}
      <p className="muted buy-place-foot">
        <button type="button" className="link" onClick={() => setWhere((w) => [...w, { roomId: rooms.find((r) => !w.some((y) => y.roomId === r.id))?.id || "", qty: "1" }])}>+ Another room</button>
        {where.length > 1 && <> · {placeTotal} in total</>}
      </p>
      </div>

      <h3>Product</h3>
      <div className="row">
        <Field label="Brand"><input value={d.brand || ""} onChange={(e) => up({ brand: e.target.value })} placeholder="e.g. Samsung, Castlery" /></Field>
        <Field label="Model"><input value={d.model || ""} onChange={(e) => up({ model: e.target.value })} placeholder="Model name or number" /></Field>
      </div>
      <Field label="Specs & features" hint="One per line"><textarea rows={5} value={d.specs || ""} onChange={(e) => up({ specs: e.target.value })} placeholder={"Front load, 10 kg\nAuto dose\nEnergy rating ✓✓✓"} /></Field>
      <div className="row">
        <Field label="Size (W × D × H)"><input value={d.size || ""} onChange={(e) => up({ size: e.target.value })} placeholder="e.g. 220 × 95 × 85 cm" /></Field>
        <Field label="Colour / finish"><input value={d.colour || ""} onChange={(e) => up({ colour: e.target.value })} /></Field>
      </div>

      <h3>Where & how much</h3>
      <div className="row">
        <Field label="Supplier / shop"><input value={d.supplier || ""} onChange={(e) => up({ supplier: e.target.value })} placeholder="e.g. Courts, Gain City, IKEA" /></Field>
        <Field label="Link"><input value={d.link || ""} onChange={(e) => up({ link: e.target.value })} placeholder="Product page" /></Field>
      </div>
      <div className="row">
        <Field label="Lowest price seen (S$)"><input inputMode="decimal" value={nums.priceLow} onChange={(e) => setNums({ ...nums, priceLow: e.target.value })} placeholder="each" /></Field>
        <Field label="Highest price seen (S$)"><input inputMode="decimal" value={nums.priceHigh} onChange={(e) => setNums({ ...nums, priceHigh: e.target.value })} placeholder="each" /></Field>
      </div>
      <div className="row">
        <Field label="Actual price (S$)" hint="What we pay, each"><input inputMode="decimal" value={nums.price} onChange={(e) => setNums({ ...nums, price: e.target.value })} /></Field>
        <Field label="Delivery date"><input type="date" value={d.deliveryOn || ""} onChange={(e) => up({ deliveryOn: e.target.value })} /></Field>
      </div>
      <Field label="Warranty"><input value={d.warranty || ""} onChange={(e) => up({ warranty: e.target.value })} placeholder="e.g. 2 years, 10 years compressor" /></Field>
      <p className="muted" style={{ fontSize: ".88rem" }}>
        {linked ? <>In Spending as "{linked.item}" ({money(linked.amount)}). Saving updates its amount.</>
          : <button type="button" className="link" onClick={addToSpend}>+ Add to Spending</button>}
      </p>

      <h3>Thoughts</h3>
      <Field label="Dislikes"><textarea rows={2} value={d.dislikes || ""} onChange={(e) => up({ dislikes: e.target.value })} placeholder="What we don't love about it" /></Field>
      <Field label="Notes"><textarea rows={2} value={d.notes || ""} onChange={(e) => up({ notes: e.target.value })} /></Field>
    </Modal>
  );
}


/** Everything the buy list can be filtered by. Kept in localStorage so the list opens the way you left it. */
type Filters = {
  q: string; kind: string; room: string; necessity: "" | "need" | "nice" | "unset";
  supplier: string; brand: string; min: string; max: string;
  priced: "" | "actual" | "estimate" | "none"; spend: "" | "yes" | "no"; delivery: "" | "set" | "unset";
};
const NO_FILTERS: Filters = { q: "", kind: "", room: "", necessity: "", supplier: "", brand: "", min: "", max: "", priced: "", spend: "", delivery: "" };
const FILTERS_KEY = "buyFilters";
const loadFilters = (): Filters => {
  try { return { ...NO_FILTERS, ...JSON.parse(localStorage.getItem(FILTERS_KEY) || "{}") }; } catch { return NO_FILTERS; }
};
const money0 = (s: string) => { const n = Number(s.replace(/[,$\s]/g, "")); return s.trim() && Number.isFinite(n) ? n : null; };
const norm = (s?: string) => (s || "").trim().toLowerCase();

function matches(p: Product, f: Filters) {
  const q = norm(f.q);
  if (q && ![p.name, p.kind, p.brand, p.model, p.supplier, p.specs, p.size, p.colour, p.warranty, p.notes, p.dislikes].some((x) => norm(x).includes(q))) return false;
  if (f.kind && p.kind !== f.kind) return false;
  if (f.room && !inRoom(p, f.room)) return false;
  if (f.necessity && (f.necessity === "unset" ? !!p.necessity : p.necessity !== f.necessity)) return false;
  if (f.supplier && norm(p.supplier) !== norm(f.supplier)) return false;
  if (f.brand && norm(p.brand) !== norm(f.brand)) return false;
  const lo = money0(f.min), hi = money0(f.max);
  if (lo !== null || hi !== null) {
    if (!p.price && !p.priceLow && !p.priceHigh) return false;
    // A price range matches when any part of it falls inside the filter (all for the quantity wanted).
    const low = (p.price ?? p.priceLow ?? p.priceHigh ?? 0) * qty(p), high = (p.price ?? p.priceHigh ?? p.priceLow ?? 0) * qty(p);
    if ((lo !== null && high < lo) || (hi !== null && low > hi)) return false;
  }
  const priced = p.price ? "actual" : p.priceLow || p.priceHigh ? "estimate" : "none";
  if (f.priced && priced !== f.priced) return false;
  if (f.spend && (f.spend === "yes") !== !!p.expenseId) return false;
  if (f.delivery && (f.delivery === "set") !== !!p.deliveryOn) return false;
  return true;
}

function FilterPanel({ f, set, products, rooms }: { f: Filters; set: (f: Filters) => void; products: Product[]; rooms: { id: string; name: string }[] }) {
  const up = (p: Partial<Filters>) => set({ ...f, ...p });
  const distinct = (get: (p: Product) => string | undefined) =>
    [...new Map(products.map((p) => get(p)?.trim()).filter((x): x is string => !!x).map((x) => [x.toLowerCase(), x])).values()].sort((a, b) => a.localeCompare(b));
  const kinds = KINDS.filter((k) => products.some((p) => p.kind === k));
  return (
    <div className="card buy-filters">
      <Field label="Search"><input type="search" value={f.q} onChange={(e) => up({ q: e.target.value })} placeholder="Name, brand, specs, notes…" /></Field>
      <Field label="Need it?">
        <select value={f.necessity} onChange={(e) => up({ necessity: e.target.value as Filters["necessity"] })}>
          <option value="">Any</option><option value="need">Necessity</option><option value="nice">Optional</option><option value="unset">Not set</option>
        </select>
      </Field>
      <Field label="Type"><select value={f.kind} onChange={(e) => up({ kind: e.target.value })}><option value="">All types</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select></Field>
      <Field label="Room"><select value={f.room} onChange={(e) => up({ room: e.target.value })}><option value="">All rooms</option><option value="home">Whole home</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
      <Field label="Total cost from (S$)"><input inputMode="decimal" value={f.min} onChange={(e) => up({ min: e.target.value })} placeholder="0" /></Field>
      <Field label="Total cost up to (S$)"><input inputMode="decimal" value={f.max} onChange={(e) => up({ max: e.target.value })} placeholder="Any" /></Field>
      <Field label="Price"><select value={f.priced} onChange={(e) => up({ priced: e.target.value as Filters["priced"] })}><option value="">Any</option><option value="actual">Actual price set</option><option value="estimate">Estimate only</option><option value="none">No price yet</option></select></Field>
      <Field label="Brand"><select value={f.brand} onChange={(e) => up({ brand: e.target.value })}><option value="">All brands</option>{distinct((p) => p.brand).map((b) => <option key={b}>{b}</option>)}</select></Field>
      <Field label="Supplier"><select value={f.supplier} onChange={(e) => up({ supplier: e.target.value })}><option value="">All suppliers</option>{distinct((p) => p.supplier).map((b) => <option key={b}>{b}</option>)}</select></Field>
      <Field label="In Spending"><select value={f.spend} onChange={(e) => up({ spend: e.target.value as Filters["spend"] })}><option value="">Any</option><option value="yes">Added</option><option value="no">Not added</option></select></Field>
      <Field label="Delivery"><select value={f.delivery} onChange={(e) => up({ delivery: e.target.value as Filters["delivery"] })}><option value="">Any</option><option value="set">Date set</option><option value="unset">No date</option></select></Field>
    </div>
  );
}

/** Categories that pros and cons are grouped by; a bullet names one as "Cost: Cheap". */
const TYPE_CATEGORIES = ["Cost", "Space", "Performance", "Upkeep", "Install", "Look", "Other"];
const splitCat = (b: string) => {
  const m = b.match(/^\s*([A-Za-z]+)\s*:\s*(.+)$/);
  const cat = m && TYPE_CATEGORIES.find((c) => c.toLowerCase() === m[1].toLowerCase());
  return cat ? { cat, text: m![2].trim() } : { cat: "Other", text: b.trim() };
};
const pickKey = (type: string, sign: "+" | "-", bullet: string) => `${type}|${sign}|${bullet}`;

/** Card button that opens the types of this item; Gemini can fill them in. */
function ProductTypes({ p }: { p: Product }) {
  const { ai } = useApp();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const types = Array.isArray(p.types) ? p.types : [];
  if (!types.length && !ai.ready) return null;
  const generate = async () => {
    setBusy(true);
    try {
      await api(`/api/products/${p.id}/types`, { method: "POST" });
      await load();
    } catch (e) {
      reportError(e instanceof Error ? e.message : "Could not list the types");
    } finally {
      setBusy(false);
    }
  };
  const picks = (p.typePicks || []).length;
  return (
    <div className="buy-types">
      {types.length
        ? <button className="small" onClick={() => setOpen(true)}>⚖ {types.length} types · pros & cons{picks ? ` · ${picks} picked` : ""}</button>
        : <button className="small" disabled={busy} onClick={generate}>{busy ? "Thinking…" : "✦ Types, pros & cons"}</button>}
      {open && <TypesModal p={p} busy={busy} onRefresh={ai.ready ? generate : undefined} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Types side by side, pros and cons grouped by category. Tap the ones that matter; the rest are struck out. */
function TypesModal({ p, busy, onRefresh, onClose }: { p: Product; busy: boolean; onRefresh?: () => void; onClose: () => void }) {
  const types = Array.isArray(p.types) ? p.types : [];
  const [picked, setPicked] = useState<string[]>(p.typePicks || []);
  const has = new Set(picked);
  const toggle = (k: string) => {
    const next = has.has(k) ? picked.filter((x) => x !== k) : [...picked, k];
    setPicked(next);
    save("products", { ...p, typePicks: next });
  };
  const cats = TYPE_CATEGORIES.filter((c) => types.some((t) => [...t.pros, ...t.cons].some((b) => splitCat(b).cat === c)));
  const score = (t: ProductType) => t.pros.filter((b) => has.has(pickKey(t.name, "+", b))).length - t.cons.filter((b) => has.has(pickKey(t.name, "-", b))).length;
  const best = picked.length ? Math.max(...types.map(score)) : null;
  const bullet = (t: ProductType, sign: "+" | "-", b: string) => {
    const k = pickKey(t.name, sign, b);
    const on = has.has(k);
    return (
      <li key={k}>
        <button type="button" className={`tp-bullet ${sign === "+" ? "pro" : "con"}${on ? " on" : picked.length ? " off" : ""}`} aria-pressed={on} onClick={() => toggle(k)}>
          {splitCat(b).text}
        </button>
      </li>
    );
  };
  return (
    <Modal title={`${p.name}: types`} onClose={onClose} wide footer={<>
      {picked.length > 0 && <button onClick={() => { setPicked([]); save("products", { ...p, typePicks: [] }); }}>Clear picks</button>}
      {onRefresh && <button disabled={busy} onClick={onRefresh}>{busy ? "Thinking…" : "↻ Refresh types"}</button>}
      <button className="primary" onClick={onClose} style={{ marginLeft: "auto" }}>Done</button>
    </>}>
      <p className="muted small">Tap the pros and cons that matter to you; the rest are struck out.</p>
      <div className="tp-scroll">
        <div className="tp-grid" style={{ gridTemplateColumns: `5.5rem repeat(${types.length}, minmax(150px, 1fr))` }}>
          <div className="tp-corner" />
          {types.map((t) => (
            <div key={t.name} className={`tp-head${best !== null && score(t) === best && best > 0 ? " best" : ""}`}>
              {best !== null && score(t) === best && best > 0 && <span className="tp-badge">★ Best match</span>}
              <b>{t.name}</b>
            </div>
          ))}
          {cats.map((c) => (
            <Fragment key={c}>
              <div className="tp-cat">{c}</div>
              {types.map((t) => (
                <ul key={t.name} className="tp-cell">
                  {t.pros.filter((b) => splitCat(b).cat === c).map((b) => bullet(t, "+", b))}
                  {t.cons.filter((b) => splitCat(b).cat === c).map((b) => bullet(t, "-", b))}
                </ul>
              ))}
            </Fragment>
          ))}
          <div className="tp-corner" />
          {types.map((t) => {
            const pros = t.pros.filter((b) => has.has(pickKey(t.name, "+", b))).length;
            const cons = t.cons.filter((b) => has.has(pickKey(t.name, "-", b))).length;
            return <div key={t.name} className="tp-foot">{picked.length ? <><span className="ok-text">+{pros}</span> · <span className="bad-text">−{cons}</span> that matter</> : null}</div>;
          })}
        </div>
      </div>
    </Modal>
  );
}

type SortKey = "name" | "brand" | "supplier" | "room" | "cost" | "need" | "status" | "delivery";

export function ProductCard({ p, room, onEdit }: { p: Product; room?: string; onEdit: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [in3d, setIn3d] = useState(false);
  const specs = specLines(p.specs);
  return (
    <article className={`card buy ${p.status}`}>
      <div className={`buy-cover${p.images.length ? "" : " none"}`} onClick={() => (p.images.length ? setOpen(0) : onEdit())}>
        {p.images.length ? <img src={imgUrl(p.images[0])} alt="" loading="lazy" /> : <span aria-hidden>{ICON[p.kind] || "📦"}</span>}
        {p.images.length > 1 && <span className="badge">{p.images.length} photos</span>}
      </div>
      <div className="buy-body" onClick={onEdit}>
        <div className="buy-head"><h3>{p.name}</h3><span className={`pill buy-${p.status}`}>{PRODUCT_STATUS[p.status]}</span></div>
        {(p.brand || p.model) && <span className="buy-sub"><b>{[p.brand, p.model].filter(Boolean).join(" ")}</b></span>}
        <span className="buy-sub">{[room || "Whole home", p.supplier].filter(Boolean).join(" · ")}</span>
        <PriceText p={p} />
        {specs.length > 0 && <ul className="buy-specs">{specs.slice(0, 4).map((s) => <li key={s}>{s}</li>)}{specs.length > 4 && <li className="muted">+{specs.length - 4} more</li>}</ul>}
        <div className="buy-tags">
          {p.necessity && <span className={`pill ${p.necessity}`}>{p.necessity === "need" ? "Necessity" : "Optional"}</span>}
          {p.size && <span className="pill nice">{p.size}</span>}
          {p.deliveryOn && <span className="pill plat">Delivery {day(p.deliveryOn)}</span>}
          {p.expenseId && <span className="pill nice">In Spending</span>}
        </div>
        {p.dislikes && <div className="note worry"><b>Dislikes</b><p className="pre">{p.dislikes}</p></div>}
      </div>
      <ProductTypes p={p} />
      {p.status !== "dropped" && <div className="buy-types"><button className="small" onClick={() => setIn3d(true)}>🧊 3D model</button></div>}
      {in3d && <In3D product={p} onClose={() => setIn3d(false)} />}
      {p.link && <a className="idea-src" href={href(p.link)} target="_blank" rel="noreferrer">Product page ↗</a>}
      {open !== null && <Lightbox ids={p.images} start={open} onClose={() => setOpen(null)} />}
    </article>
  );
}

function ProductTable({ list, roomName, onEdit, sort, onSort }: {
  list: Product[]; roomName: (id?: string) => string; onEdit: (p: Product) => void;
  sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void;
}) {
  const total = list.filter((p) => p.status !== "dropped").reduce((s, p) => s + cost(p), 0);
  const Th = ({ k, children }: { k: SortKey; children: string }) => (
    <th aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      <button type="button" className="th-sort" onClick={() => onSort(k)}>{children}<span aria-hidden>{sort.key === k ? (sort.dir === 1 ? " ▲" : " ▼") : ""}</span></button>
    </th>
  );
  return (
    <div className="card compare buy-table">
      <table>
        <thead><tr><th /><Th k="name">Item</Th><Th k="brand">Brand / model</Th><th>Specs</th><Th k="supplier">Supplier</Th><Th k="room">Room</Th><Th k="cost">Price</Th><Th k="need">Need</Th><Th k="status">Status</Th><Th k="delivery">Delivery</Th></tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id} onClick={() => onEdit(p)}>
              <td className="thumbcell">{p.images[0] ? <img src={imgUrl(p.images[0])} alt="" loading="lazy" /> : <span aria-hidden>{ICON[p.kind] || "📦"}</span>}</td>
              <td><button type="button" className="row-open" onClick={(e) => { e.stopPropagation(); onEdit(p); }}><b>{p.name}</b></button>{p.qty && p.qty > 1 ? <small className="muted"> × {p.qty}</small> : null}<br /><small className="muted">{p.kind}</small></td>
              <td>{[p.brand, p.model].filter(Boolean).join(" ") || "—"}</td>
              <td><span className="clamp">{specLines(p.specs).join(" · ") || "—"}</span></td>
              <td>{p.supplier || "—"}</td>
              <td className={places(p).length > 1 ? "" : "nowrap"}>{placeText(p, roomName)}</td>
              <td className="num"><PriceText p={p} /></td>
              <td>{p.necessity ? <span className={`pill ${p.necessity}`}>{p.necessity === "need" ? "Necessity" : "Optional"}</span> : "—"}</td>
              <td><span className={`pill buy-${p.status}`}>{PRODUCT_STATUS[p.status]}</span></td>
              <td className="nowrap">{day(p.deliveryOn) || "—"}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td /><td colSpan={5}>{list.length} item{list.length === 1 ? "" : "s"} · total (actual price, else top of range; dropped not counted)</td><td className="num">{money(total)}</td><td colSpan={3} /></tr></tfoot>
      </table>
    </div>
  );
}

/** Our appliance budget list, from the old spreadsheet ("BUdget List – Appliances Cost"). */
const STARTER: Array<[string, string, "need" | "nice", Partial<Product>?]> = [
  ["Washing machine", "Appliance", "need", { priceLow: 1500, priceHigh: 3000, specs: "Front load\nSmart technology (washing cycle based on load)\nWash bedsheet\nEnergy efficiency\nWrinkle free\nOdour removal\nAuto dose" }],
  ["Fridge", "Appliance", "need", { brand: "Samsung", priceLow: 4500, priceHigh: 6000, specs: "Auto ice maker\nLeft right orientation\nFrost-free\nDoor alerts if left open\nInventory tracking\nAuto door open" }],
  ["Air fryer", "Appliance", "need"], ["Microwave", "Appliance", "need"], ["Rice cooker", "Appliance", "need"], ["Water heater", "Appliance", "need"],
  ["Stigen", "Appliance", "need", { specs: "Remove odour\nRemove wrinkles" }],
  ["Water dispenser", "Appliance", "need"], ["Door lock", "Electronics", "need"], ["Aircon", "Appliance", "need"], ["Fan", "Appliance", "need"], ["Wifi router", "Electronics", "need"],
  ["Dryer", "Appliance", "nice"],
  ["Cleaning robot", "Appliance", "nice", { specs: "Mopping\nVacuum\nWater point\nHair detangling\nHot water cleaning" }],
  ["Hair dryer", "Appliance", "nice"], ["TV", "Electronics", "nice"], ["Oven", "Appliance", "nice"], ["Coffee machine", "Appliance", "nice"], ["Pressure cooker", "Appliance", "nice"],
  ["CCTV", "Electronics", "nice", { specs: "See house break-in\nSecurity" }],
  ["Dehumidifier", "Appliance", "nice"],
];

export default function Products({ embedded }: { embedded?: boolean }) {
  const { products, rooms, user } = useApp();
  const [editing, setEditing] = useState<Product | null>(null);
  const [online, setOnline] = useState(false);
  const [status, setStatus] = useState<"active" | ProductStatus>("active");
  const [filters, setFiltersState] = useState<Filters>(loadFilters);
  const setFilters = (f: Filters) => { setFiltersState(f); localStorage.setItem(FILTERS_KEY, JSON.stringify(f)); };
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "status", dir: 1 });
  const onSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "cost" ? -1 : 1 }));
  type View = "cards" | "table";
  const [view, setView] = useState<View>(() => (localStorage.getItem("buyView") === "table" ? "table" : "cards"));
  const pickView = (v: View) => { setView(v); localStorage.setItem("buyView", v); };
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name || "Whole home";

  const byDefault = (a: Product, b: Product) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || (a.necessity === "need" ? 0 : 1) - (b.necessity === "need" ? 0 : 1) || a.name.localeCompare(b.name);
  const list = useMemo(() => {
    const text = (x?: string) => (x || "").toLowerCase();
    // Empty values always sort last, whichever way.
    const cmpText = (a: string, b: string) => (!a && !b ? 0 : !a ? 1 : !b ? -1 : a.localeCompare(b) * sort.dir);
    const by: Record<SortKey, (a: Product, b: Product) => number> = {
      name: (a, b) => a.name.localeCompare(b.name) * sort.dir,
      brand: (a, b) => cmpText(text([a.brand, a.model].filter(Boolean).join(" ")), text([b.brand, b.model].filter(Boolean).join(" "))),
      supplier: (a, b) => cmpText(text(a.supplier), text(b.supplier)),
      room: (a, b) => roomName(a.roomId).localeCompare(roomName(b.roomId)) * sort.dir,
      cost: (a, b) => { const x = cost(a), y = cost(b); return !x && !y ? 0 : !x ? 1 : !y ? -1 : (x - y) * sort.dir; },
      need: (a, b) => { const r = (p: Product) => (p.necessity === "need" ? 0 : p.necessity === "nice" ? 1 : 2); return r(a) === 2 || r(b) === 2 ? r(a) - r(b) : (r(a) - r(b)) * sort.dir; },
      status: (a, b) => (STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)) * sort.dir,
      delivery: (a, b) => cmpText(a.deliveryOn || "", b.deliveryOn || ""),
    };
    return products
      .filter((p) => (status === "active" ? p.status !== "dropped" : p.status === status) && matches(p, filters))
      .sort((a, b) => by[sort.key](a, b) || byDefault(a, b));
  }, [products, rooms, status, filters, sort]);
  const active = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter((k) => filters[k] !== NO_FILTERS[k]).length;

  const chosen = products.filter(isChosen);
  const chosenTotal = chosen.reduce((s, p) => s + cost(p), 0);
  const unpriced = chosen.filter((p) => !p.price && !p.priceLow && !p.priceHigh).length;
  const bought = products.filter(isBought);
  const considering = products.filter((p) => p.status === "considering");
  const lo = considering.reduce((s, p) => s + (p.priceLow ?? p.priceHigh ?? 0) * qty(p), 0);
  const hi = considering.reduce((s, p) => s + (p.priceHigh ?? p.priceLow ?? 0) * qty(p), 0);
  const needsOpen = considering.filter((p) => p.necessity === "need");
  const count = (s: "active" | ProductStatus) => products.filter((p) => (s === "active" ? p.status !== "dropped" : p.status === s)).length;

  const missingStarter = STARTER.filter(([n]) => !products.some((p) => p.name.toLowerCase() === n.toLowerCase()));
  const importStarter = () => {
    const t = Date.now();
    missingStarter.forEach(([name, k, necessity, extra], i) => save("products", { id: uid(), name, kind: k, necessity, status: "considering", images: [], by: user.name, createdAt: t + i, ...extra }));
  };

  return (
    <section>
      {!embedded && <h1>Furniture & appliances</h1>}
      <p className="lede">Everything we're buying for the home: photos, brand and model, specs, where to buy it and what it costs.</p>

      <div className="tiles">
        <div className="tile"><span>Decided</span><b>{money(chosenTotal)}</b><small>{chosen.length} item{chosen.length === 1 ? "" : "s"}{unpriced ? ` · ${unpriced} without a price` : ""}</small></div>
        <div className="tile"><span>Bought</span><b>{money(bought.reduce((s, p) => s + cost(p), 0))}</b><small>{bought.length} ordered or delivered</small></div>
        <div className="tile"><span>Still considering</span><b>{considering.length}</b><small>{hi ? (lo === hi ? `About ${money(hi)}` : `${money(lo)} – ${money(hi)} est.`) : "No prices yet"}</small></div>
        <div className={`tile${needsOpen.length ? " bad" : " good"}`}><span>Necessities to decide</span><b>{needsOpen.length}</b><small className="clamp" style={{ WebkitLineClamp: 2 }}>{needsOpen.length ? needsOpen.map((p) => p.name).join(", ") : "All chosen"}</small></div>
      </div>

      <div className="chips" role="group" aria-label="Status">
        {(["active", ...STATUS_ORDER] as const).map((s) => (
          <button key={s} className={`chip${status === s ? " on" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {s === "active" ? "All" : PRODUCT_STATUS[s]}<span>{count(s)}</span>
          </button>
        ))}
      </div>
      <div className="bar buy-bar">
        <button type="button" className={active ? "on-filter" : ""} aria-expanded={showFilters} aria-controls="buy-filters" onClick={() => setShowFilters(!showFilters)}>
          Filters{active ? ` (${active})` : ""} {showFilters ? "▴" : "▾"}
        </button>
        {active > 0 && <button type="button" className="link" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>}
        <div className="seg" role="group" aria-label="View">
          <button className={view === "cards" ? "on" : ""} aria-pressed={view === "cards"} onClick={() => pickView("cards")}>Cards</button>
          <button className={view === "table" ? "on" : ""} aria-pressed={view === "table"} onClick={() => pickView("table")}>Table</button>
        </div>
        <span className="grow" />
        {products.length > 0 && missingStarter.length === STARTER.length && <button className="link" onClick={importStarter}>Import appliance list</button>}
        <button onClick={() => setOnline(true)}>🛒 From online</button>
        <button className="primary" onClick={() => setEditing(blankProduct())}>+ Add item</button>
      </div>
      {online && <In3D onClose={() => setOnline(false)} />}

      {showFilters && <div id="buy-filters"><FilterPanel f={filters} set={setFilters} products={products} rooms={rooms} /></div>}
      {products.length > 0 && (active > 0 || status !== "active") && <p className="muted buy-count" role="status">Showing {list.length} of {products.length} items.</p>}

      {list.length === 0 ? (
        <Empty>
          {products.length ? "Nothing matches these filters." : <>Nothing here yet. Add the furniture and appliances you've decided on, with photos, price, supplier and specs.<br />
            <button className="primary" onClick={() => setEditing(blankProduct())}>Add the first item</button>{" "}
            <button onClick={importStarter}>Import our appliance list ({STARTER.length})</button></>}
        </Empty>
      ) : view === "table"
        ? <ProductTable list={list} roomName={roomName} onEdit={setEditing} sort={sort} onSort={onSort} />
        : <div className="buy-grid">{list.map((p) => <ProductCard key={p.id} p={p} room={placeText(p, roomName)} onEdit={() => setEditing(p)} />)}</div>}

      {editing && <ProductForm product={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

/** One room's furniture and appliances, in the Rooms tab: what's confirmed, and what's still being considered. */
export function RoomFurniture({ room }: { room: { id: string; name: string } }) {
  const { products, rooms } = useApp();
  const [editing, setEditing] = useState<Product | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [online, setOnline] = useState(false);
  // Items with no room (or a room since deleted) belong to the Whole home room, if there is one.
  const isWhole = /whole/i.test(room.name);
  const placed = (p: Product) => places(p).filter((x) => x.roomId && rooms.some((r) => r.id === x.roomId));
  const mine = products.filter((p) => (placed(p).length ? placed(p).some((x) => x.roomId === room.id) : isWhole));
  // An item split across rooms counts here only for the ones in this room.
  const here = (p: Product) => (p.rooms?.length ? p.rooms.find((x) => x.roomId === room.id)?.qty ?? qty(p) : qty(p));
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name || "Whole home";
  const confirmed = mine.filter(isChosen).sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name));
  const considering = mine.filter((p) => p.status === "considering").sort((a, b) => (a.necessity === "need" ? 0 : 1) - (b.necessity === "need" ? 0 : 1) || a.name.localeCompare(b.name));
  const total = confirmed.reduce((s, p) => s + (cost(p) / qty(p)) * here(p), 0);
  const shown = showAll ? [...confirmed, ...considering] : confirmed;
  return (
    <div data-tour="room-furniture">
      <div className="bar tour-head">
        <h2 className="section">Furniture</h2>
        <span className="muted ck-sum">{confirmed.length} confirmed{total ? ` · ${money(total)}` : ""}</span>
        <span className="grow" />
        {considering.length > 0 && <button className="link" onClick={() => setShowAll(!showAll)}>{showAll ? "Confirmed only" : `Show ${considering.length} still considering`}</button>}
        <button onClick={() => setOnline(true)}>🛒 From online</button>
        <button onClick={() => setEditing({ ...blankProduct(), roomId: isWhole ? undefined : room.id })}>+ Item</button>
      </div>
      {online && <In3D room={room.id} onClose={() => setOnline(false)} />}
      {shown.length === 0
        ? <p className="muted">{considering.length ? `Nothing confirmed yet. ${considering.length} item${considering.length === 1 ? "" : "s"} still being considered.` : "Nothing on the list for this room yet. Add an item, or tick a type in the checklist and tap + Furniture."}</p>
        : <div className="buy-grid">{shown.map((p) => <ProductCard key={p.id} p={p} room={p.rooms?.length ? placeText(p, roomName) : room.name} onEdit={() => setEditing(p)} />)}</div>}
      {editing && <ProductForm product={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
