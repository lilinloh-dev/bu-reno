import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type LatLng = { lat: number; lng: number };

const SINGAPORE: L.LatLngTuple = [1.3521, 103.8198];
const icon = L.divIcon({
  className: "pin-icon", iconSize: [34, 44], iconAnchor: [17, 43], tooltipAnchor: [0, -42],
  html: '<svg viewBox="0 0 34 44" width="34" height="44" aria-hidden="true"><path d="M17 43C17 43 32 27 32 16A15 15 0 0 0 2 16C2 27 17 43 17 43Z" fill="#b04a38" stroke="#fff" stroke-width="2"/><path d="M10 16.5 17 10l7 6.5V23h-4.6v-4.4h-4.8V23H10Z" fill="#fff"/></svg>',
});

/** The map itself (loaded only when shown): OneMap's tiles, which draw each HDB block with its number. */
export default function PinMap({ pin, label, onMove }: { pin: LatLng | null; label: string; /** Set while the pin is being placed: tap the map or drag the pin. */ onMove?: (p: LatLng) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const marker = useRef<L.Marker>();
  const move = useRef(onMove);
  move.current = onMove;
  const placing = !!onMove;

  useEffect(() => {
    // The page keeps scrolling over the map: zoom with the buttons, a double tap or a pinch.
    const m = L.map(box.current!, { scrollWheelZoom: false, dragging: !L.Browser.mobile, minZoom: 11, maxZoom: 19 })
      .setView(pin ? [pin.lat, pin.lng] : SINGAPORE, pin ? 18 : 12);
    m.attributionControl.setPrefix(false);
    L.tileLayer("https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png", {
      minZoom: 11, maxZoom: 19, detectRetina: true,
      attribution: '<img src="https://www.onemap.gov.sg/web-assets/images/logo/om_logo.png" alt="" style="height:16px;width:16px;vertical-align:middle"> <a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener noreferrer">OneMap</a> &copy; contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener noreferrer">Singapore Land Authority</a>',
    }).addTo(m);
    L.control.scale({ imperial: false, position: "topright" }).addTo(m);
    m.on("click", (e) => move.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    return () => { m.remove(); map.current = marker.current = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lat = pin?.lat, lng = pin?.lng;
  useEffect(() => {
    const m = map.current!;
    if (lat === undefined || lng === undefined) { marker.current?.remove(); marker.current = undefined; return; }
    if (!marker.current) {
      const k = L.marker([lat, lng], { icon, alt: "Our home" }).addTo(m);
      k.on("dragend", () => { const p = k.getLatLng(); move.current?.({ lat: p.lat, lng: p.lng }); });
      marker.current = k;
    } else marker.current.setLatLng([lat, lng]);
    if (!move.current) m.setView([lat, lng], Math.max(m.getZoom(), 18));
  }, [lat, lng]);

  useEffect(() => {
    const k = marker.current;
    if (!k) return;
    k.unbindTooltip();
    // Text, not HTML: the label comes from the address people type in.
    if (label) { const t = document.createElement("span"); t.textContent = label; k.bindTooltip(t, { permanent: true, direction: "top", className: "pin-label" }); }
  }, [label, lat, lng]);

  useEffect(() => {
    const m = map.current!;
    if (placing) { marker.current?.dragging?.enable(); m.dragging.enable(); }
    else { marker.current?.dragging?.disable(); if (L.Browser.mobile) m.dragging.disable(); }
  }, [placing, lat, lng]);

  return <div ref={box} className={`pin-map${placing ? " placing" : ""}`} role="region" aria-label="Map of where our home is" />;
}
