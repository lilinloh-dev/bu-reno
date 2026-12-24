import { lazy, Suspense, useState } from "react";
import { saveHome, useApp } from "../store";
import { blockAddress, directionsUrl, mapsUrl, pinKey, pinOf, unitOf } from "../place";
import type { LatLng } from "./PinMap";

const PinMap = lazy(() => import("./PinMap"));
const wait = <div className="pin-map wait"><span className="spinner" /></div>;

const shortLabel = (address: string, unit?: string) => [address.split(",")[0], unit].filter(Boolean).join(" · ");
const Links = ({ pin }: { pin: LatLng }) => (
  <>
    <a href={mapsUrl(pin)} target="_blank" rel="noreferrer">Google Maps ↗</a>
    <a href={directionsUrl(pin)} target="_blank" rel="noreferrer">Directions ↗</a>
  </>
);

/** The map as the share link shows it: the block, without the unit number. */
export function SharedMap({ place }: { place: { lat: number; lng: number; address: string } }) {
  return (
    <section className="card home-map">
      <div className="bar tight"><div className="grow"><h3>Where it is</h3><p>{place.address}</p></div><Links pin={place} /></div>
      <Suspense fallback={wait}><PinMap pin={place} label={shortLabel(place.address)} /></Suspense>
    </section>
  );
}

/** Our home on the map. The pin is placed by hand, or by Claude through update_home. */
export default function HomeMap({ note }: { note?: string }) {
  const { home } = useApp();
  const address = blockAddress(home.address);
  const pin = pinOf(home);
  const [draft, setDraft] = useState<LatLng | null | undefined>(undefined);
  const placing = draft !== undefined;

  if (!address) return null;
  const keep = () => {
    if (draft) saveHome({ pin: { lat: +draft.lat.toFixed(6), lng: +draft.lng.toFixed(6), for: pinKey(home.address) } });
    setDraft(undefined);
  };
  return (
    <section className="card home-map">
      <div className="bar tight">
        <div className="grow"><h3>Where it is</h3><p>{home.address}</p>{note && <p className="muted">{note}</p>}</div>
        {placing ? (
          <>
            <button className="ghost" onClick={() => setDraft(undefined)}>Cancel</button>
            <button className="primary" disabled={!draft} onClick={keep}>Save pin</button>
          </>
        ) : (
          <>
            {pin && <Links pin={pin} />}
            <button className="link" onClick={() => setDraft(pin)}>{pin ? "Move pin" : "Place pin"}</button>
          </>
        )}
      </div>
      {placing && <p className="muted">Tap the map or drag the pin to the exact spot, e.g. our stack's side of the block.</p>}
      {!placing && !pin && <p className="muted">No pin yet. Tap Place pin, zoom in to the block and tap it.</p>}
      {(pin || placing) && <Suspense fallback={wait}><PinMap pin={placing ? draft : pin} label={shortLabel(address, unitOf(home.address))} onMove={placing ? setDraft : undefined} /></Suspense>}
    </section>
  );
}
