import { useMemo, useState } from "react";
import { imgUrl, money, remove, reportError, save, uid, useApp } from "../store";
import type { Expense, Product, ProductStatus } from "../types";
import { confirmDelete, Empty, Field, Images, Lightbox, Modal } from "../ui";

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
/** Best guess at what an item costs in total: the actual price, else the top of the range. */
export const cost = (p: Product) => (p.price ?? p.priceHigh ?? p.priceLow ?? 0) * qty(p);
const specLines = (s?: string) => (s || "").split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
const day = (d?: string) => (d ? new Date(d).toLocaleDateString("en-SG", { day: "numeric", month: "short" }) : "");
const href = (l: string) => (/^https?:/.test(l) ? l : `https://${l}`);

function PriceText({ p }: { p: Product }) {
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

function ProductForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const { products, rooms, expenses, user } = useApp();
  const isNew = !products.some((x) => x.id === product.id);
  const [d, setD] = useState<Product>({ ...product, images: product.images || [] });
  const [nums, setNums] = useState({
    priceLow: product.priceLow != null ? String(product.priceLow) : "",
    priceHigh: product.priceHigh != null ? String(product.priceHigh) : "",
    price: product.price != null ? String(product.price) : "",
    qty: product.qty && product.qty > 1 ? String(product.qty) : "",
  });
  const up = (p: Partial<Product>) => setD((x) => ({ ...x, ...p }));
  const linked = d.expenseId ? expenses.find((e) => e.id === d.expenseId) : undefined;

  const build = (): Product | null => {
    if (!d.name.trim()) { reportError("What is it? Add a name"); return null; }
    try {
      const q = numOrUndef(nums.qty, "Quantity");
      return {
        ...d, name: d.name.trim(), by: d.by || user.name,
        priceLow: numOrUndef(nums.priceLow, "Lowest price"), priceHigh: numOrUndef(nums.priceHigh, "Highest price"),
        price: numOrUndef(nums.price, "Actual price"), qty: q && q > 1 ? Math.round(q) : undefined,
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
        <Field label="Room"><select value={d.roomId || ""} onChange={(e) => up({ roomId: e.target.value || undefined })}><option value="">Whole home</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Need it?"><select value={d.necessity || ""} onChange={(e) => up({ necessity: (e.target.value || undefined) as Product["necessity"] })}><option value="">—</option><option value="need">Necessity</option><option value="nice">Optional</option></select></Field>
        <Field label="Quantity"><input inputMode="numeric" value={nums.qty} onChange={(e) => setNums({ ...nums, qty: e.target.value })} placeholder="1" /></Field>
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

function ProductCard({ p, room, onEdit }: { p: Product; room?: string; onEdit: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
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
      {p.link && <a className="idea-src" href={href(p.link)} target="_blank" rel="noreferrer">Product page ↗</a>}
      {open !== null && <Lightbox ids={p.images} start={open} onClose={() => setOpen(null)} />}
    </article>
  );
}

function ProductTable({ list, roomName, onEdit }: { list: Product[]; roomName: (id?: string) => string; onEdit: (p: Product) => void }) {
  const total = list.filter((p) => p.status !== "dropped").reduce((s, p) => s + cost(p), 0);
  return (
    <div className="card compare buy-table">
      <table>
        <thead><tr><th /><th>Item</th><th>Brand / model</th><th>Specs</th><th>Supplier</th><th>Room</th><th>Price</th><th>Need</th><th>Status</th></tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id} onClick={() => onEdit(p)}>
              <td className="thumbcell">{p.images[0] ? <img src={imgUrl(p.images[0])} alt="" loading="lazy" /> : <span aria-hidden>{ICON[p.kind] || "📦"}</span>}</td>
              <td><b>{p.name}</b>{p.qty && p.qty > 1 ? <small className="muted"> × {p.qty}</small> : null}<br /><small className="muted">{p.kind}</small></td>
              <td>{[p.brand, p.model].filter(Boolean).join(" ") || "—"}</td>
              <td><span className="clamp">{specLines(p.specs).join(" · ") || "—"}</span></td>
              <td>{p.supplier || "—"}</td>
              <td className="nowrap">{roomName(p.roomId)}</td>
              <td className="num"><PriceText p={p} /></td>
              <td>{p.necessity ? <span className={`pill ${p.necessity}`}>{p.necessity === "need" ? "Necessity" : "Optional"}</span> : "—"}</td>
              <td><span className={`pill buy-${p.status}`}>{PRODUCT_STATUS[p.status]}</span></td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td /><td colSpan={5}>Total (actual price, else top of range)</td><td className="num">{money(total)}</td><td colSpan={2} /></tr></tfoot>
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

export default function Products() {
  const { products, rooms, user } = useApp();
  const [editing, setEditing] = useState<Product | null>(null);
  const [status, setStatus] = useState<"active" | ProductStatus>("active");
  const [kind, setKind] = useState("");
  const [room, setRoom] = useState("");
  const [view, setView] = useState<"cards" | "table">(() => (localStorage.getItem("buyView") === "table" ? "table" : "cards"));
  const pickView = (v: "cards" | "table") => { setView(v); localStorage.setItem("buyView", v); };
  const roomName = (id?: string) => rooms.find((r) => r.id === id)?.name || "Whole home";

  const list = useMemo(() => products
    .filter((p) => (status === "active" ? p.status !== "dropped" : p.status === status) && (!kind || p.kind === kind) && (!room || (p.roomId || "home") === room))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || (a.necessity === "need" ? 0 : 1) - (b.necessity === "need" ? 0 : 1) || a.name.localeCompare(b.name)),
  [products, status, kind, room]);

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
  const usedKinds = KINDS.filter((k) => products.some((p) => p.kind === k));

  return (
    <section>
      <h1>Furniture & appliances</h1>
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
      <div className="bar">
        <div className="filters">
          <select className="compact" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type"><option value="">All types</option>{usedKinds.map((k) => <option key={k}>{k}</option>)}</select>
          <select className="compact" value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room"><option value="">All rooms</option><option value="home">Whole home</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        </div>
        <div className="seg" role="group" aria-label="View">
          <button className={view === "cards" ? "on" : ""} aria-pressed={view === "cards"} onClick={() => pickView("cards")}>Cards</button>
          <button className={view === "table" ? "on" : ""} aria-pressed={view === "table"} onClick={() => pickView("table")}>Table</button>
        </div>
        <span className="grow" />
        {products.length > 0 && missingStarter.length === STARTER.length && <button className="link" onClick={importStarter}>Import appliance list</button>}
        <button className="primary" onClick={() => setEditing(blankProduct())}>+ Add item</button>
      </div>

      {list.length === 0 ? (
        <Empty>
          {products.length ? "Nothing matches these filters." : <>Nothing here yet. Add the furniture and appliances you've decided on, with photos, price, supplier and specs.<br />
            <button className="primary" onClick={() => setEditing(blankProduct())}>Add the first item</button>{" "}
            <button onClick={importStarter}>Import our appliance list ({STARTER.length})</button></>}
        </Empty>
      ) : view === "table"
        ? <ProductTable list={list} roomName={roomName} onEdit={setEditing} />
        : <div className="buy-grid">{list.map((p) => <ProductCard key={p.id} p={p} room={p.roomId ? roomName(p.roomId) : undefined} onEdit={() => setEditing(p)} />)}</div>}

      {editing && <ProductForm product={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
