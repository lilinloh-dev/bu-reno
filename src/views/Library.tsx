import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Modal } from "../ui";
import { imgUrl, useApp } from "../store";
import { productDims, type Dims, type Piece } from "../furniture3d";
import { LIB_ROOMS, LIB_TYPES, LIBRARY, libPicture, setOf, shopLink, similarLink, typeOfProduct, type LibItem, type LibType } from "../library";
import type { Product } from "../types";

type Ours = { product: Product; dims: Dims; type: LibType };
const cm = (mm: number) => Math.round(mm / 10);
const size = (d: Dims) => `${cm(d.w)} × ${cm(d.d)} × ${cm(d.h)} cm`;
const TYPES = Object.keys(LIB_TYPES) as LibType[];

/**
 * The furniture library: ours from the Buy list and five real models of each type, as pictures or a table of sizes.
 * Adds one to the flat, or, given a piece, puts one in its place (starting with the same type).
 */
export default function Library({ replacing, type, pieces, onPick, onOurs, onOriginal, onOwn, onClose }: {
  /** The piece to replace, and what type it is. */ replacing?: Piece; type?: LibType | null; pieces: Piece[];
  onPick: (item: LibItem, set: boolean) => void; onOurs: (p: Product, d: Dims) => void; onOriginal: (set: boolean) => void; onOwn: () => void; onClose: () => void;
}) {
  const { products } = useApp();
  const [find, setFind] = useState("");
  const [room, setRoom] = useState<string | null>(null);
  const [only, setOnly] = useState<LibType | null>(type ?? null);
  const [table, setTable] = useState(() => localStorage.getItem("reno.libTable") === "on");
  const set = replacing ? setOf(replacing, pieces).length : 1;
  const [all, setAll] = useState(true);
  const words = useDeferredValue(find).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const close = useCallback(onClose, []);
  const ours = useMemo(() => products.flatMap((product): Ours[] => {
    const t = product.status === "dropped" ? null : typeOfProduct(product), dims = t && productDims(product);
    return t && dims ? [{ product, dims, type: t }] : [];
  }), [products]);
  const has = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  // Searching looks through everything.
  const types = TYPES.filter((t) => words.length > 0 || (only ? t === only : !room || LIB_TYPES[t].in.includes(room)));
  const groups = types.map((t) => ({
    t, label: LIB_TYPES[t].label,
    ours: ours.filter((o) => o.type === t && has(`${LIB_TYPES[t].label} ${o.product.name} ${o.product.brand ?? ""} ${o.product.colour ?? ""}`)),
    items: LIBRARY.filter((i) => i.type === t && has(`${LIB_TYPES[t].label} ${i.name} ${i.brand} ${i.colour}`)),
  })).filter((g) => g.ours.length + g.items.length);
  const isNow = (o: { lib?: string; product?: string }) => !!replacing && (o.lib ? replacing.lib?.id === o.lib : replacing.product?.id === o.product);
  const verb = replacing ? "Use" : "Add";
  const changed = !!replacing?.lib && !replacing.key.startsWith("l:");
  /** How it differs from the one it would replace, side to side. */
  const wider = (d: Dims) => {
    const was = replacing && (replacing.lib || replacing.product ? replacing.w : null), by = was ? cm(d.w - was) : 0;
    return by ? `${Math.abs(by)} cm ${by > 0 ? "wider" : "narrower"}` : "";
  };
  const chip = (label: string, on: boolean, go: () => void) => <button key={label} type="button" className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={go}>{label}</button>;

  return (
    <div className="over-3d">
      <Modal wide title={replacing ? `Replace: ${replacing.label}` : "Furniture library"} onClose={close}>
        <div className="lib-top">
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find furniture" aria-label="Find furniture" />
          <div className="seg" role="group" aria-label="Show as">
            {([["Pictures", false], ["Table", true]] as const).map(([l, on]) => <button key={l} type="button" className={table === on ? "on" : ""} aria-pressed={table === on} onClick={() => { setTable(on); localStorage.setItem("reno.libTable", on ? "on" : "off"); }}>{l}</button>)}
          </div>
        </div>
        <div className="lib-chips" role="group" aria-label="Room">
          {chip("All", !room && !only, () => { setRoom(null); setOnly(null); })}
          {type && chip(LIB_TYPES[type].label, only === type, () => { setRoom(null); setOnly(type); })}
          {LIB_ROOMS.map((r) => chip(r, room === r, () => { setRoom(r); setOnly(null); }))}
        </div>
        {set > 1 && <label className="lib-all"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Change all {set} of them</label>}
        {changed && <p className="lib-note">In place of {replacing!.was}. <button type="button" className="link" onClick={() => onOriginal(all)}>↺ Put the original back</button></p>}

        {groups.map((g) => (
          <section key={g.t} className="lib-group">
            <h3>{g.label}</h3>
            {table ? (
              <div className="lib-scroll"><table className="lib-table">
                <thead><tr><th>Item</th><th>W</th><th>D</th><th>H</th><th>Shop</th><th /></tr></thead>
                <tbody>
                  {g.ours.map(({ product: p, dims }) => <tr key={p.id} className="ours"><td><b>{p.name}</b><span>Buy list{p.brand ? ` · ${p.brand}` : ""}</span></td><td>{cm(dims.w)}</td><td>{cm(dims.d)}</td><td>{cm(dims.h)}</td>
                    <td>{p.link && /^https?:/i.test(p.link) ? <a href={p.link} target="_blank" rel="noreferrer">Link ↗</a> : "–"}</td><td>{isNow({ product: p.id }) ? "Here now" : <button type="button" onClick={() => onOurs(p, dims)}>{verb}</button>}</td></tr>)}
                  {g.items.map((i) => <tr key={i.id}><td><b>{i.name}</b><span>{[i.brand, i.colour].filter(Boolean).join(" · ")}</span></td><td>{cm(i.w)}</td><td>{cm(i.d)}</td><td>{cm(i.h)}</td>
                    <td><a href={shopLink(i)} target="_blank" rel="noreferrer">Link ↗</a></td><td>{isNow({ lib: i.id }) ? "Here now" : <button type="button" onClick={() => onPick(i, all)}>{verb}</button>}</td></tr>)}
                </tbody>
              </table></div>
            ) : (
              <ul className="lib-grid">
                {g.ours.map(({ product: p, dims }) => (
                  <li key={p.id} className={isNow({ product: p.id }) ? "now" : ""}>
                    <button type="button" disabled={isNow({ product: p.id })} onClick={() => onOurs(p, dims)} aria-label={`${verb} ${p.name}`}>
                      <span className="lib-pic">{p.images[0] ? <img src={imgUrl(p.images[0])} alt="" loading="lazy" /> : <i>🛋</i>}<em>Buy list</em></span>
                      <b>{p.name}</b><span>{size(dims)}</span><span>{isNow({ product: p.id }) ? "Here now" : wider(dims)}</span>
                    </button>
                    {p.link && /^https?:/i.test(p.link) && <a href={p.link} target="_blank" rel="noreferrer">Shop page ↗</a>}
                  </li>
                ))}
                {g.items.map((i) => (
                  <li key={i.id} className={isNow({ lib: i.id }) ? "now" : ""}>
                    <button type="button" disabled={isNow({ lib: i.id })} onClick={() => onPick(i, all)} aria-label={`${verb} ${i.name}`}>
                      <span className="lib-pic"><img src={libPicture(i)} alt="" loading="lazy" width={320} height={260} /></span>
                      <b>{i.name}</b><span>{size(i)}</span><span>{isNow({ lib: i.id }) ? "Here now" : wider(i)}</span>
                    </button>
                    <span className="lib-links"><a href={shopLink(i)} target="_blank" rel="noreferrer">Shop page ↗</a><a href={similarLink(i)} target="_blank" rel="noreferrer" aria-label={`Similar to ${i.name} in Singapore`}>Similar in SG ↗</a></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {!groups.length && <p className="muted">Nothing like that here. Add it from its shop page below.</p>}
        <div className="lib-own"><b>Found something else?</b><button type="button" onClick={onOwn}>+ Add your own</button><span className="muted">From a shop link or its size, with its .glb model if you have one. It then shows here too.</span></div>
        <p className="muted lib-credit">Models, pictures and sizes: <a href="https://amazon-berkeley-objects.s3.amazonaws.com/index.html" target="_blank" rel="noreferrer">Amazon Berkeley Objects</a> © Amazon.com, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, made smaller for phones. Most are sold in the US or UK and some may be discontinued, so check the shop page.</p>
      </Modal>
    </div>
  );
}
