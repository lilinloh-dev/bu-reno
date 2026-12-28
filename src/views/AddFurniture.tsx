import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { api, reportError, save, saveHome, uid, useApp } from "../store";
import { Field, Images, Modal } from "../ui";
import type { Place3D, Product, Shape3D } from "../types";
import { footprint, furnitureOf, itemOf, modelled, productDims, productParts, type Dims } from "../furniture3d";
import { FLAT, ROOMS3D } from "../model3d";
import { PLAN_VERSION } from "../fitout3d";
import { asKind, guessKind, SHAPES, SHAPE_KINDS, shapeLook, type ShapeKind } from "../shapes3d";
import { facing, findSpots, usualRoom, type Spot } from "../autoplace";
import { findSizes, listType, readLink, type FoundProduct, type FoundSize } from "../readProduct";

const ModelPreview = lazy(() => import("./ModelPreview"));
const cm = (mm?: number) => (mm ? String(Math.round(mm) / 10) : "");
const sizeText = (s: { w?: number; d?: number; h?: number }) => [s.w, s.d, s.h].map((v) => cm(v) || "?").join(" × ") + " cm";
const useDebounced = <T,>(v: T, ms: number) => { const [x, setX] = useState(v); useEffect(() => { const t = setTimeout(() => setX(v), ms); return () => clearTimeout(t); }, [v, ms]); return x; };

/**
 * Furniture from a shop's page into the 3D view: reads the link (or pasted text), builds a model at its exact size and
 * finds it a spot. All by rules in the browser, with no AI. Also gives a Buy list item (`product`) its model and spot.
 */
export default function AddFurniture({ product, room: startRoom, onClose, onPlaced }: {
  product?: Product; room?: string; onClose: () => void; /** After saving: the room and piece to show. */ onPlaced: (room: string, key: string) => void;
}) {
  const { home, products, rooms, user } = useApp();
  const names = (id: string) => rooms.find((r) => r.id === id)?.name || id.replace(/^r_/, "").replace(/_/g, " ");
  const known = product && productDims(product), exact = product && modelled(product);
  const [link, setLink] = useState(product?.link ?? "");
  const [pasted, setPasted] = useState("");
  const [pasting, setPasting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [found, setFound] = useState<FoundProduct | null>(null);
  const [sizes, setSizes] = useState<FoundSize[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [open, setOpen] = useState(!!product);

  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [colour, setColour] = useState(product?.colour ?? "");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState<Product["status"]>(product?.status ?? "considering");
  const [v, setV] = useState<[string, string, string]>([cm(known?.w), cm(known?.d), cm(known?.h)]);
  const [sizeFrom, setSizeFrom] = useState<FoundSize | null>(null);
  /** The kind and colours follow the name and colour until they're picked by hand. */
  const [kindPick, setKindPick] = useState<ShapeKind | null>(product?.shape3d ? asKind(product.shape3d.kind) : null);
  const [lookPick, setLookPick] = useState<Partial<Shape3D>>(product?.shape3d ?? {});
  const kind = kindPick ?? guessKind(name);
  const own = product?.roomId && ROOMS3D[product.roomId] ? product.roomId : undefined;
  const [roomPick, setRoomPick] = useState<string | null>(startRoom && ROOMS3D[startRoom] ? startRoom : own ?? null);
  const room = roomPick ?? usualRoom(kind);
  const [n, setN] = useState(0);

  const text = `${name} ${colour} ${product?.specs ?? ""}`;
  const look: Shape3D = useMemo(() => ({ ...shapeLook(kind, text), ...lookPick, kind }), [kind, text, lookPick]);
  const typed = v.map((x) => Math.round(parseFloat(x.replace(",", ".")) * 10)) as [number, number, number];
  const ok = typed[0] >= 50 && typed[1] >= 5 && typed[2] >= 5 && typed.every((x) => x <= 6000);
  const dims = useDebounced(useMemo<Dims | null>(() => (ok ? { w: typed[0], d: typed[1], h: typed[2] } : null), [ok, ...typed]), 250);
  const tall = !!dims && dims.h > FLAT.height;
  const draft = useMemo<Product>(() => ({ ...(product ?? { id: "new", kind: "Furniture", status: "considering", images: [], createdAt: 0 }), name, colour, shape3d: look }), [product, name, colour, look]);
  const parts = useMemo(() => (dims ? productParts(draft, dims) : null), [draft, dims]);

  const key = product && `p:${product.id}`;
  const standing = useMemo(() => furnitureOf(home, products).placed.filter((p) => p.key !== key), [home, products, key]);
  const yardOpen = localStorage.getItem("reno.3dYardWall") !== "keep";
  const spots = useMemo(() => (dims && !tall ? findSpots(room, kind, dims, standing, yardOpen) : []), [room, kind, dims, tall, standing, yardOpen]);
  /** With no spot here, the other rooms it would go in. */
  const elsewhere = useMemo(() => (dims && !tall && !spots.length ? SHAPES[kind].rooms.filter((r) => r !== room && findSpots(r, kind, dims, standing, yardOpen).length) : []), [spots, dims, tall, kind, room, standing, yardOpen]);
  useEffect(() => { setN(0); }, [spots]);
  const spot: Spot | undefined = spots[n] ?? spots[0];

  const twin = !product && link.trim() ? products.find((p) => p.link?.trim() === link.trim()) : undefined;
  const pickSize = (s: FoundSize) => { setV([cm(s.w), cm(s.d), cm(s.h)]); setSizeFrom(s); };
  const takeSizes = (list: FoundSize[]) => { setSizes(list); if (list[0]) pickSize(list[0]); };

  async function read() {
    const url = /^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
    setBusy(true); setTrouble("");
    try {
      const f = await readLink(url);
      setFound(f); setLink(url); setOpen(true);
      if (!product) { setName(f.name ?? ""); setBrand(f.brand ?? ""); setColour(f.colour ?? ""); }
      if (f.price && (!f.currency || f.currency === "SGD")) setPrice(String(f.price));
      setPhoto(images.length ? null : f.images[0] ?? null);
      takeSizes(f.sizes);
      if (!f.sizes.length) { setTrouble("No size written on that page (some shops only show it in a picture). Copy it from the page and paste it, or type it in below."); setPasting(true); }
    } catch (e) {
      setOpen(true); setPasting(true);
      setTrouble(`${e instanceof Error ? e.message : "Couldn't read that page"}. Open it yourself, copy the product details and paste them here, or fill in the size below.`);
    } finally {
      setBusy(false);
    }
  }
  function paste(t: string) {
    setPasted(t);
    const list = findSizes(t, kind);
    if (list.length) { takeSizes(list); setTrouble(""); setOpen(true); }
  }

  const [cad, setCad] = useState(product?.model3d ?? ""), [cadBusy, setCadBusy] = useState(false);
  /** Keeps a model file, and takes its size if none is filled in. */
  async function takeCad(file: File | undefined) {
    if (!file) return;
    setCadBusy(true);
    try {
      const { readCad } = await import("../cad3d"), d = await readCad(file);
      const r = await api<{ id: string }>("/api/img", { method: "POST", body: file, headers: { "Content-Type": "model/gltf-binary" } });
      setCad(r.id);
      if (!v.some(Boolean)) setV([cm(d.w), cm(d.d), cm(d.h)]);
    } catch (e) { reportError(e instanceof Error ? e.message : "Couldn't read that model"); } finally { setCadBusy(false); }
  }

  async function add() {
    if (!name.trim()) return reportError("What is it? Add a name");
    if (!dims || !ok) return reportError("Add its width, depth and height first");
    setSaving(true);
    try {
      const pics = [...images];
      if (photo) {
        const r = await api<{ id: string }>("/api/page-image", { method: "POST", body: JSON.stringify({ url: photo }) }).catch(() => null);
        if (r) pics.push(r.id); else reportError("The shop's photo couldn't be saved. You can add one on the Buy list.");
      }
      const id = product?.id ?? uid(), seen = Number(price.replace(/[,$\s]/g, "")) || undefined;
      const item: Product = {
        ...(product ?? { id, kind: listType(kind), by: user.name, createdAt: Date.now(), supplier: found?.shop, roomId: room, ...(seen ? { priceLow: seen, priceHigh: seen } : {}) }),
        name: name.trim(), brand: brand.trim() || undefined, colour: colour.trim() || undefined, link: link.trim() || undefined, status, images: pics,
        size: sizeText(dims), dims, shape3d: look, model3d: cad || undefined,
      };
      // Nowhere free: in the middle of the room, to move by hand.
      const o = ROOMS3D[room].outline, xs = o.map((p) => p[0]), ys = o.map((p) => p[1]);
      const at: Place3D = { room, x: spot?.x ?? Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: spot?.y ?? Math.round((Math.min(...ys) + Math.max(...ys)) / 2), rot: spot?.rot ?? 0, hidden: false, plan: PLAN_VERSION };
      const layout = { ...(home.layout3d ?? {}), [`p:${id}`]: at }, old = spot?.instead;
      if (old) layout[old.key] = { room: old.room, x: old.x, y: old.y, rot: old.rot, hidden: true, plan: PLAN_VERSION };
      if (!(await save("products", item))) return;
      if (!(await saveHome({ layout3d: layout }))) return;
      onPlaced(room, `p:${id}`);
    } finally {
      setSaving(false);
    }
  }

  const oldName = spot?.instead && (itemOf(spot.instead, products)?.name ?? spot.instead.label);
  return (
    <div className="over-3d">
      <Modal wide title={product ? `${product.name}: 3D model` : "Furniture from online"} onClose={onClose} footer={open ? <>
        <span className="grow" /><button className="ghost" onClick={onClose}>Cancel</button>
        <button className="primary" disabled={saving || !dims || !ok || tall} onClick={add}>{saving ? "Saving…" : spot?.instead ? "Swap it in" : "Place in 3D"}</button>
      </> : undefined}>
        <form className="af-link" onSubmit={(e) => { e.preventDefault(); if (link.trim()) read(); }}>
          <Field label="Link to the shop's page"><input autoFocus={!product} inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste the product link" /></Field>
          <button className={open ? "" : "primary"} disabled={busy || !link.trim()}>{busy ? "Reading…" : "Read page"}</button>
        </form>
        {twin && <p className="callout">Already on the Buy list as “{twin.name}”. Use “3D model” on its card to place that one.</p>}
        {!open && <p className="muted af-note">Reads the name, photo, price and size off the page. No AI credits used. <button type="button" className="link" onClick={() => { setOpen(true); setPasting(true); }}>No link? Type it in</button></p>}
        {trouble && <p className="callout" role="status">{trouble}</p>}
        {open && (pasting
          ? <Field label="Or paste the product details" hint={pasted && !findSizes(pasted, kind).length ? "No size found in that text yet" : undefined}><textarea rows={3} value={pasted} onChange={(e) => paste(e.target.value)} placeholder="e.g. Width 220 cm, Depth 95 cm, Height 85 cm" /></Field>
          : <p className="af-note"><button type="button" className="link" onClick={() => setPasting(true)}>Paste the product details instead</button></p>)}

        {open && <>
          <div className="row">
            <Field label="Item"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 3-seater sofa" /></Field>
            <Field label="Shape"><select value={kind} disabled={!!exact} onChange={(e) => setKindPick(e.target.value as ShapeKind)}>{SHAPE_KINDS.map((k) => <option key={k} value={k}>{SHAPES[k].label}</option>)}</select></Field>
          </div>
          <div className="af-size" role="group" aria-label="Size in centimetres">
            {(["Width", "Depth", "Height"] as const).map((t, i) => (
              <Field key={t} label={`${t} (cm)`}><input inputMode="decimal" value={v[i]} placeholder={`e.g. ${cm([SHAPES[kind].usual.w, SHAPES[kind].usual.d, SHAPES[kind].usual.h][i])}`}
                onChange={(e) => { const x = [...v] as [string, string, string]; x[i] = e.target.value.replace(/[^\d.,]/g, ""); setV(x); setSizeFrom(null); }} /></Field>
            ))}
          </div>
          {sizes.length > 1 && <div className="chips af-sizes" role="group" aria-label="Sizes found">{sizes.map((s) => <button type="button" key={s.from + sizeText(s)} className={`chip${sizeFrom === s ? " on" : ""}`} aria-pressed={sizeFrom === s} onClick={() => pickSize(s)}>{sizeText(s)}</button>)}</div>}
          {sizeFrom && <p className="muted af-note">From the page: “{sizeFrom.from}”{sizeFrom.unsure ? ". No unit was written, so check it's right" : ""}{sizeFrom.w && sizeFrom.d && sizeFrom.h ? "" : ". Fill in what's missing"}. Check it before you buy.</p>}
          {tall && <p className="callout bad">Taller than the ceiling ({FLAT.height / 10} cm).</p>}

          <div className="af-two">
            <div>
              {parts && dims
                ? <Suspense fallback={<div className="mp-view" />}><ModelPreview parts={parts} dims={dims} name={name || SHAPES[kind].label} /></Suspense>
                : <div className="mp-view af-empty"><p className="muted">Fill in all three sizes to see the model</p></div>}
              {exact ? <p className="muted af-note">Modelled from its photos.</p> : <div className="af-look">
                <label>Colour <input type="color" value={look.color} onChange={(e) => setLookPick({ ...lookPick, color: e.target.value })} /></label>
                <label>Legs / frame <input type="color" value={look.wood} onChange={(e) => setLookPick({ ...lookPick, wood: e.target.value })} /></label>
                {kind === "lsofa" && <label>Long side <select value={look.side} onChange={(e) => setLookPick({ ...lookPick, side: e.target.value as Shape3D["side"] })}><option value="left">Left</option><option value="right">Right</option></select></label>}
              </div>}
            </div>
            <div>
              <Field label="Room"><select value={room} onChange={(e) => setRoomPick(e.target.value)}>{Object.keys(ROOMS3D).map((id) => <option key={id} value={id}>{names(id)}</option>)}</select></Field>
              {dims && !tall && <SpotPlan room={room} dims={dims} standing={standing} spot={spot} />}
              {dims && !tall && (spot ? <>
                <div className="af-spots"><b>Spot {spots.indexOf(spot) + 1} of {spots.length}</b><span className="grow" />{spots.length > 1 && <button type="button" onClick={() => setN((spots.indexOf(spot) + 1) % spots.length)}>Another spot</button>}</div>
                <ul className="af-why">
                  {oldName && <li className="swap">Takes the place of {oldName}</li>}
                  {spot.why.map((w) => <li key={w}>{w}</li>)}
                  {spot.watch.map((w) => <li key={w} className="watch">{w}</li>)}
                </ul>
              </> : <p className="callout">No good spot in {names(room)}: it would block a door, the way through or what's there.{elsewhere.length > 0 && <> It fits in {elsewhere.map((r, i) => <span key={r}>{i ? ", " : ""}<button type="button" className="link" onClick={() => setRoomPick(r)}>{names(r)}</button></span>)}.</>} Placing it puts it mid-room to move by hand.</p>)}
            </div>
          </div>

          <div className="row">
            <Field label="Brand"><input value={brand} onChange={(e) => setBrand(e.target.value)} /></Field>
            <Field label="Colour / finish"><input value={colour} onChange={(e) => setColour(e.target.value)} /></Field>
          </div>
          <div className="row">
            {!product && <Field label="Price seen (S$)" hint={found?.price && found.currency && found.currency !== "SGD" ? `The page says ${found.currency} ${found.price}` : undefined}><input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>}
            <Field label="Status"><select value={status} onChange={(e) => setStatus(e.target.value as Product["status"])}><option value="considering">Considering</option><option value="decided">Decided</option><option value="ordered">Ordered</option><option value="delivered">Delivered</option></select></Field>
          </div>
          {!!found?.images.length && <div className="af-photos" role="group" aria-label="Photo to keep">
            {found.images.map((u) => <button type="button" key={u} className={photo === u ? "on" : ""} aria-pressed={photo === u} aria-label="Keep this photo" onClick={() => setPhoto(photo === u ? null : u)}><img src={u} alt="" referrerPolicy="no-referrer" loading="lazy" /></button>)}
          </div>}
          <Field label="Its 3D model (.glb), if the maker has one" hint={cad ? "Shown in the 3D view at the size above. If it faces the wrong way, turn it there." : "The shape above is used without one."}>
            {cad ? <button type="button" onClick={() => setCad("")}>✓ Model added · Remove</button> : <input type="file" accept=".glb,model/gltf-binary" disabled={cadBusy} onChange={(e) => takeCad(e.target.files?.[0])} />}
          </Field>
          <Field label="Your own photos"><Images ids={images} onChange={setImages} /></Field>
          <p className="muted af-note">The overall size is exact; legs, cushions and doors are typical of the shape. No AI credits used.</p>
        </>}
      </Modal>
    </div>
  );
}

/** The room from above with what stands in it and the spot picked; the arrow shows which way it faces. */
function SpotPlan({ room, dims, standing, spot }: { room: string; dims: Dims; standing: ReturnType<typeof furnitureOf>["placed"]; spot?: Spot }) {
  const o = ROOMS3D[room].outline, xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), P = 250;
  const x = Math.min(...xs) - P, y = Math.min(...ys) - P, w = Math.max(...xs) + P - x, h = Math.max(...ys) + P - y;
  const f = spot && footprint({ ...dims, rot: spot.rot }), go = spot && facing(spot.rot), k = Math.max(w, h) / 100;
  return (
    <svg className="af-plan" viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label="Where it goes, from above">
      <rect x={x} y={y} width={w} height={h} className="wall" />
      {FLAT.holes.map((q, i) => <polygon key={i} points={q.join(" ")} className="other" />)}
      <polygon points={o.join(" ")} className="floor" />
      {FLAT.openings.map((d, i) => <rect key={i} x={d.x0} y={d.y0} width={d.x1 - d.x0} height={d.y1 - d.y0} className={d.kind === "window" ? "window" : "door"} />)}
      {standing.filter((p) => (p.z0 ?? 0) < 1900 && !p.passable && p.key !== spot?.instead?.key).map((p) => <rect key={p.key} x={-p.w / 2} y={-p.d / 2} width={p.w} height={p.d} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`} className="thing" strokeWidth={k * 0.2} />)}
      {spot && f && go && <g className="spot" strokeWidth={k * 0.6}>
        <rect x={spot.x - f.w / 2} y={spot.y - f.d / 2} width={f.w} height={f.d} />
        <path d={`M${spot.x} ${spot.y} l${go[0] * k * 6} ${go[1] * k * 6} m${-go[0] * k * 2 - go[1] * k * 2} ${-go[1] * k * 2 - go[0] * k * 2} l${go[0] * k * 2 + go[1] * k * 2} ${go[1] * k * 2 + go[0] * k * 2} l${-go[0] * k * 2 + go[1] * k * 2} ${-go[1] * k * 2 + go[0] * k * 2}`} fill="none" />
      </g>}
    </svg>
  );
}
