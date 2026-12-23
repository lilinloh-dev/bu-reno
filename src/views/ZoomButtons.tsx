/** How much one tap of + (or one press of the key) narrows the view. */
export const ZOOM_STEP = 0.8;

/** Which way a key zooms: 1 in, -1 out, 0 neither. Ctrl/Cmd +/- is left to the browser. */
export const zoomKey = (e: KeyboardEvent) =>
  e.ctrlKey || e.metaKey || e.altKey ? 0 : e.key === "+" || e.key === "=" ? 1 : e.key === "-" || e.key === "_" ? -1 : 0;

/** + and − over a walk-through. `onZoom` gets what to multiply the field of view by. */
export default function ZoomButtons({ onZoom, canIn, canOut }: { onZoom: (k: number) => void; canIn: boolean; canOut: boolean }) {
  return (
    <div className="tour-zoom" role="group" aria-label="Zoom">
      <button onClick={() => onZoom(ZOOM_STEP)} disabled={!canIn} aria-label="Zoom in" title="Zoom in (+)">+</button>
      <button onClick={() => onZoom(1 / ZOOM_STEP)} disabled={!canOut} aria-label="Zoom out" title="Zoom out (−)">−</button>
    </div>
  );
}
