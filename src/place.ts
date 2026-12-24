/**
 * Where the home is on the map. The pin is kept with the home details (never in this repository) and belongs
 * to the address it was placed for, so moving to another postal code asks for a new one.
 * No DOM or React here: the Worker imports this file too.
 */
import type { Home, Pin } from "./types";

/** The address without its unit number, which is all a map (or anyone with the share link) needs. */
export const blockAddress = (address = "") => address
  .replace(/#\s*[\w]+\s*-\s*[\w/]+/g, "")
  .split(",").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ");

export const unitOf = (address = "") => address.match(/#\s*[\w]+\s*-\s*[\w/]+/)?.[0].replace(/\s+/g, "");
export const postalOf = (address = "") => address.match(/\b\d{6}\b/)?.[0];

/** What a pin is tied to: the postal code, or the address without its unit when there is none. */
export const pinKey = (address?: string) => postalOf(address) || blockAddress(address);

export const validPin = (p?: Pin | null): p is Pin => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

/** The home's pin, if it was placed for the address the home has now. */
export const pinOf = (home: Pick<Home, "address" | "pin">): Pin | null =>
  validPin(home.pin) && home.pin.for === pinKey(home.address) ? home.pin : null;

export const mapsUrl = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const directionsUrl = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
