import { createHmac, timingSafeEqual } from "node:crypto";
import { setting } from "./settings.mts";

const COOKIE = "reno_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export type User = { email: string; name: string; picture?: string };


const env = setting;
// Local development only (set in .dev.vars, never in Cloudflare).
const isDev = () => env("DEV") === "true";

function secret() {
  const s = env("SESSION_SECRET");
  if (s) return s;
  if (isDev()) return "dev-only-secret";
  throw new Error("SESSION_SECRET is not set");
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export const allowedEmails = () =>
  env("ALLOWED_EMAILS").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export function publicConfig() {
  return {
    googleClientId: env("GOOGLE_CLIENT_ID"),
    devLogin: isDev() && !!env("DEV_LOGIN_EMAIL"),
    configured: !!(env("GOOGLE_CLIENT_ID") && env("SESSION_SECRET") && allowedEmails().length),
  };
}

export function sessionCookie(user: User) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString("base64url");
  const secure = isDev() ? "" : " Secure;";
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${MAX_AGE}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function getUser(req: Request): User | null {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (p.exp < Date.now() / 1000) return null;
    // Removing someone from ALLOWED_EMAILS locks them out immediately.
    if (!isDev() && !allowedEmails().includes(String(p.email).toLowerCase())) return null;
    return { email: p.email, name: p.name, picture: p.picture };
  } catch {
    return null;
  }
}

/** Token for the phone share shortcut (iOS can't share into a web app directly). */
export function hasIngestToken(req: Request) {
  const t = env("INGEST_TOKEN");
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!t || !got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Verify a Google Sign-In ID token and check the email is on the allow-list. */
export async function verifyGoogle(credential: string): Promise<User> {
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!r.ok) throw new Error("Google did not accept that sign-in");
  const t = (await r.json()) as Record<string, string>;
  if (t.aud !== env("GOOGLE_CLIENT_ID")) throw new Error("Sign-in was issued for a different app");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(t.iss)) throw new Error("Unexpected issuer");
  if (String(t.email_verified) !== "true") throw new Error("Google email is not verified");
  const email = String(t.email).toLowerCase();
  if (!allowedEmails().includes(email)) throw new Error(`${email} is not allowed to use this app`);
  return { email, name: t.given_name || t.name || email, picture: t.picture };
}

export function devUser(): User | null {
  if (!isDev() || !env("DEV_LOGIN_EMAIL")) return null;
  return { email: env("DEV_LOGIN_EMAIL"), name: env("DEV_LOGIN_EMAIL").split("@")[0] };
}

// ---------- signed tokens (OAuth codes and tokens for the Claude connector) ----------

/** A signed, expiring token. `typ` keeps the kinds apart so one can never stand in for another. */
export function signToken(typ: string, data: Record<string, unknown>, ttlSeconds: number) {
  const payload = Buffer.from(JSON.stringify({ ...data, typ, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString("base64url");
  return `${payload}.${sign(`${typ}:${payload}`)}`;
}

export function readToken<T = Record<string, unknown>>(typ: string, token: string): (T & { exp: number }) | null {
  const [payload, sig] = (token || "").split(".");
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(`${typ}:${payload}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (p.typ !== typ || !(p.exp > Date.now() / 1000)) return null;
    return p;
  } catch {
    return null;
  }
}

/** Still on the allow-list? Checked on every connector call, so removing an email cuts access at once. */
export const isAllowed = (email: string) => isDev() || allowedEmails().includes(String(email).toLowerCase());

// After Google sign-in, send the browser back to the connector's consent page when that's where it came from.
const NEXT = "reno_next";
export function nextCookie(path: string) {
  const attrs = isDev() ? "SameSite=Lax" : "SameSite=None; Secure"; // Google's sign-in comes back as a cross-site POST
  return `${NEXT}=${encodeURIComponent(path)}; Path=/; HttpOnly; ${attrs}; Max-Age=900`;
}
export const clearNextCookie = () => `${NEXT}=; Path=/; HttpOnly; ${isDev() ? "SameSite=Lax" : "SameSite=None; Secure"}; Max-Age=0`;
export function nextPath(req: Request) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${NEXT}=([^;]+)`));
  const p = m ? decodeURIComponent(m[1]) : "";
  return p.startsWith("/oauth/authorize?") ? p : "";
}

/** A fixed keyed hash, e.g. to derive a client secret that needs no storage. */
export const mac = (s: string) => sign(`mac:${s}`);
