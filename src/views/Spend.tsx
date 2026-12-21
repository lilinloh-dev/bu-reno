import { useMemo, useState } from "react";
import { money, remove, reportError, save, saveHome, uid, useApp } from "../store";
import type { Expense, Home } from "../types";
import { confirmDelete, Empty, Field, Modal } from "../ui";

export const CATEGORIES = ["Contractor / ID", "Carpentry", "Electrical", "Plumbing", "Flooring & tiles", "Painting", "Aircon", "Appliances", "Furniture", "Lighting", "Smart home", "Fixtures & fittings", "Fees & permits", "Other"];

type BucketId = keyof NonNullable<Home["allocations"]>;
/** The four spending buckets and the usual share of the total budget for each (a starting point, not a rule). */
export const BUCKETS: { id: BucketId; name: string; pct: number; hint: string; cats: string[] }[] = [
  { id: "renovation", name: "Renovation", pct: 60, hint: "ID and contractor works", cats: ["Contractor / ID", "Carpentry", "Electrical", "Plumbing", "Flooring & tiles", "Painting", "Fees & permits", "Other"] },
  { id: "fittings", name: "Fittings", pct: 8, hint: "Toilet bowls, taps, lights, locks", cats: ["Fixtures & fittings", "Lighting", "Smart home"] },
  { id: "appliances", name: "Appliances", pct: 20, hint: "Aircon, fridge, washer, hob", cats: ["Appliances", "Aircon"] },
  { id: "furniture", name: "Furniture", pct: 12, hint: "Bed, sofa, table, chairs", cats: ["Furniture"] },
];
export const bucketOf = (category: string) => BUCKETS.find((b) => b.cats.includes(category)) || BUCKETS[0];

/** Things most homes need, to list before the quotes come in (amount 0 = still to price). */
const STARTER: Array<[string, string]> = [
  ["ID / contractor fee", "Contractor / ID"], ["Hacking & masonry", "Contractor / ID"], ["Kitchen cabinets", "Carpentry"], ["Kitchen countertop", "Carpentry"],
  ["Wardrobes", "Carpentry"], ["Shoe cabinet & TV console", "Carpentry"], ["Electrical points & wiring", "Electrical"], ["Plumbing works", "Plumbing"],
  ["Flooring", "Flooring & tiles"], ["Bathroom tiles", "Flooring & tiles"], ["Painting", "Painting"], ["Post-reno cleaning", "Other"],
  ["Toilet bowls", "Fixtures & fittings"], ["Basins & taps", "Fixtures & fittings"], ["Shower sets", "Fixtures & fittings"], ["Kitchen sink & tap", "Fixtures & fittings"],
  ["Bathroom accessories", "Fixtures & fittings"], ["Ceiling fans", "Fixtures & fittings"], ["Lights", "Lighting"], ["Digital lock", "Smart home"],
  ["Aircon system", "Aircon"], ["Fridge", "Appliances"], ["Washing machine", "Appliances"], ["Dryer", "Appliances"], ["Hob & hood", "Appliances"],
  ["Oven", "Appliances"], ["Water heater", "Appliances"], ["TV", "Appliances"],
  ["Bed frame & mattress", "Furniture"], ["Sofa", "Furniture"], ["Dining table & chairs", "Furniture"], ["Study desk & chair", "Furniture"], ["Curtains & blinds", "Furniture"],
];

function ExpenseForm({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const { rooms, expenses } = useApp();
  const isNew = !expenses.some((e) => e.id === expense.id);
  const [d, setD] = useState(expense);
  const [amount, setAmount] = useState(expense.amount ? String(expense.amount) : "");
  const [paid, setPaid] = useState(expense.paid ? String(expense.paid) : "");
  const up = (p: Partial<Expense>) => setD((x) => ({ ...x, ...p }));
  const submit = () => {
    const a = Number(amount) || 0, p = Number(paid) || 0;
    if (!d.item.trim()) return reportError("What is this for?");
    if (a < 0 || p < 0) return reportError("Amounts can't be negative");
    save("expenses", { ...d, item: d.item.trim(), amount: a, paid: p });
    onClose();
  };
  return (
    <Modal title={isNew ? "Add spending" : "Edit spending"} onClose={onClose} footer={
      <>
        {!isNew && <button className="danger ghost" onClick={() => { if (confirmDelete(`"${d.item}"`)) { remove("expenses", d.id); onClose(); } }}>Delete</button>}
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={submit}>Save</button>
      </>
    }>
      <Field label="Item"><input autoFocus={isNew} value={d.item} onChange={(e) => up({ item: e.target.value })} placeholder="e.g. Kitchen carpentry" /></Field>
      <div className="row">
        <Field label="Total cost (S$)" hint="Quoted or agreed price; 0 if not priced yet"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></Field>
        <Field label="Paid so far (S$)" hint="Deposits and instalments"><input inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" /></Field>
      </div>
      {Number(amount) > 0 && <button type="button" className="link" onClick={() => setPaid(amount)}>Mark fully paid</button>}
      <div className="row">
        <Field label="Category"><select value={d.category} onChange={(e) => up({ category: e.target.value })}>{BUCKETS.map((b) => <optgroup key={b.id} label={b.name}>{b.cats.map((c) => <option key={c}>{c}</option>)}</optgroup>)}</select></Field>
        <Field label="Room"><select value={d.roomId || ""} onChange={(e) => up({ roomId: e.target.value || undefined })}><option value="">Whole home</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="Vendor"><input value={d.vendor || ""} onChange={(e) => up({ vendor: e.target.value })} /></Field>
        <Field label="Date"><input type="date" value={d.date || ""} onChange={(e) => up({ date: e.target.value })} /></Field>
      </div>
      <Field label="Paid by"><input value={d.paidBy || ""} onChange={(e) => up({ paidBy: e.target.value })} placeholder="Name" /></Field>
      <Field label="Notes"><textarea rows={2} value={d.notes || ""} onChange={(e) => up({ notes: e.target.value })} /></Field>
    </Modal>
  );
}

export default function Spend() {
  const { expenses, rooms, home, user } = useApp();
  const [editing, setEditing] = useState<Expense | null>(null);
  const [cat, setCat] = useState("");
  const [bucket, setBucket] = useState<BucketId | "">("");
  const budget = home.budget || 0;
  const committed = expenses.reduce((s, e) => s + e.amount, 0);
  const paid = expenses.reduce((s, e) => s + e.paid, 0);
  const byCat = useMemo(() => {
    const m = new Map<string, { total: number; paid: number }>();
    expenses.forEach((e) => { const c = m.get(e.category) || { total: 0, paid: 0 }; c.total += e.amount; c.paid += e.paid; m.set(e.category, c); });
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [expenses]);
  const max = Math.max(1, ...byCat.map(([, v]) => v.total));
  const byBucket = useMemo(() => BUCKETS.map((b) => {
    const items = expenses.filter((e) => bucketOf(e.category).id === b.id);
    const set = home.allocations?.[b.id];
    return { ...b, items: items.length, toPrice: items.filter((e) => !e.amount).length, total: items.reduce((n, e) => n + e.amount, 0), paid: items.reduce((n, e) => n + e.paid, 0), suggested: Math.round((budget * b.pct) / 100), set };
  }), [expenses, home.allocations, budget]);
  const list = expenses.filter((e) => (!cat || e.category === cat) && (!bucket || bucketOf(e.category).id === bucket)).sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt);
  const setBudget = () => {
    const v = window.prompt("Total renovation budget (S$)", budget ? String(budget) : "");
    if (v === null) return;
    const n = Number(v.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(n)) saveHome({ budget: n });
  };
  const setAllocation = (b: (typeof byBucket)[number]) => {
    const v = window.prompt(`Budget for ${b.name} (S$)${b.suggested ? `. Suggested: ${b.suggested} (${b.pct}%)` : ""}. Leave empty to use the suggestion.`, b.set ? String(b.set) : "");
    if (v === null) return;
    const n = Number(v.replace(/[^0-9.]/g, ""));
    saveHome({ allocations: { ...home.allocations, [b.id]: v.trim() && Number.isFinite(n) ? n : null } as Home["allocations"] });
  };
  const missingStarter = STARTER.filter(([n]) => !expenses.some((e) => e.item.toLowerCase() === n.toLowerCase()));
  const importStarter = () => {
    const t = Date.now();
    missingStarter.forEach(([item, category], i) => save("expenses", { id: uid(), item, category, amount: 0, paid: 0, paidBy: user.name, createdAt: t - i }));
  };
  const pick = (b: BucketId) => { setCat(""); setBucket(bucket === b ? "" : b); };
  const filterName = cat || BUCKETS.find((b) => b.id === bucket)?.name || "";
  const blank = (): Expense => ({ id: uid(), item: "", category: cat || BUCKETS.find((b) => b.id === bucket)?.cats[0] || CATEGORIES[0], amount: 0, paid: 0, date: new Date().toISOString().slice(0, 10), createdAt: Date.now() });
  const left = budget - committed;

  return (
    <section>
      <h1>Spending</h1>
      <div className="tiles">
        <button className="tile" onClick={setBudget}><span>Budget</span><b>{budget ? money(budget) : "Set budget"}</b><small>Tap to change</small></button>
        <div className="tile"><span>Committed</span><b>{money(committed)}</b><small>Quoted or agreed</small></div>
        <div className="tile"><span>Paid</span><b>{money(paid)}</b><small>{money(committed - paid)} still owed</small></div>
        {budget > 0 && <div className={`tile ${left < 0 ? "bad" : "good"}`}><span>{left < 0 ? "Over budget" : "Left to commit"}</span><b>{money(Math.abs(left))}</b><small>{Math.round((committed / budget) * 100)}% of budget committed</small></div>}
      </div>

      <div className="card buckets">
        <h3>Budget by bucket {!budget && <span className="muted legend">Set a budget to see suggested splits</span>}</h3>
        {byBucket.map((b) => {
          const target = b.set ?? b.suggested;
          const over = target > 0 && b.total > target;
          const scale = Math.max(target, b.total, 1);
          return (
            <div key={b.id} className={`bucket${bucket === b.id ? " on" : ""}`}>
              <button className="bucket-main" onClick={() => pick(b.id)}>
                <span className="bucket-name"><b>{b.name}</b><small>{b.hint}</small></span>
                <span className="cat-bar"><i className="paid" style={{ width: `${(b.paid / scale) * 100}%` }} /><i className={over ? "over" : "owed"} style={{ width: `${(Math.max(0, b.total - b.paid) / scale) * 100}%` }} /></span>
                <span className="cat-amt">{money(b.total)}<small className={over ? "bad-text" : "muted"}>{target ? `${over ? "over" : "of"} ${money(over ? b.total - target : target)}` : `${b.items} item${b.items === 1 ? "" : "s"}`}</small></span>
              </button>
              <button className="link" onClick={() => setAllocation(b)}>{b.set != null ? `Budget ${money(b.set)}` : budget ? `${b.pct}% suggested` : "Set budget"}</button>
              {b.toPrice > 0 && <small className="muted bucket-note">{b.toPrice} to price</small>}
            </div>
          );
        })}
      </div>

      {byCat.length > 0 && (
        <div className="card cats">
          <h3>By category <span className="muted legend"><i className="sw paid" />Paid <i className="sw owed" />Owed</span></h3>
          {byCat.map(([c, v]) => (
            <button key={c} className={`cat-row${cat === c ? " on" : ""}`} onClick={() => { setBucket(""); setCat(cat === c ? "" : c); }}>
              <span className="cat-name">{c}</span>
              <span className="cat-bar"><i className="paid" style={{ width: `${(v.paid / max) * 100}%` }} /><i className="owed" style={{ width: `${(Math.max(0, v.total - v.paid) / max) * 100}%` }} /></span>
              <span className="cat-amt">{money(v.total)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="bar">
        <h2>{filterName || "All items"}</h2>
        {filterName && <button className="link" onClick={() => { setCat(""); setBucket(""); }}>Show all</button>}
        <span className="grow" />
        {expenses.length > 0 && missingStarter.length === STARTER.length && <button className="link" onClick={importStarter}>Add starter list</button>}
        <button className="primary" onClick={() => setEditing(blank())}>+ Spending</button>
      </div>
      {expenses.length === 0 ? (
        <Empty>
          <b>Nothing recorded yet.</b>
          <ol className="steps">
            <li>Set your total budget above. It splits into suggested budgets per bucket ({BUCKETS.map((b) => `${b.name.toLowerCase()} ${b.pct}%`).join(", ")}); tap a bucket's budget to change it.</li>
            <li>List what your home needs, each in a category: start from the common list and delete what you don't need.</li>
            <li>As quotes come in and you pay, fill in the total cost and "paid so far". The buckets and categories above update against your budgets.</li>
          </ol>
          <button className="primary" onClick={importStarter}>Add starter list ({STARTER.length} items)</button>
        </Empty>
      ) : list.length === 0 ? <Empty>Nothing in {filterName} yet.</Empty> : (
        <div className="card table">
          {list.map((e) => {
            const status = !e.amount ? "To price" : e.paid <= 0 ? "Not paid" : e.paid < e.amount ? "Part paid" : "Paid";
            return (
              <button className="tr" key={e.id} onClick={() => setEditing(e)}>
                <span className="td-main"><b>{e.item}</b><small>{[e.category, rooms.find((r) => r.id === e.roomId)?.name, e.vendor, e.date && new Date(e.date).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "2-digit" })].filter(Boolean).join(" · ")}</small></span>
                <span className="td-amt"><b className={e.amount ? "" : "muted"}>{e.amount ? money(e.amount) : "–"}</b><small className={`st ${status === "Paid" ? "ok" : status === "Part paid" ? "part" : ""}`}>{status}{status === "Part paid" ? ` ${money(e.paid)}` : ""}</small></span>
              </button>
            );
          })}
        </div>
      )}
      {editing && <ExpenseForm expense={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
