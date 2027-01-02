import { createHash } from "node:crypto";
import * as auth from "./lib/auth.mts";
import { claimOnce } from "./lib/store.mts";
import { isUserError, TOOLS } from "./lib/tools.mts";

/**
 * Claude connector: a remote MCP server at /mcp, protected by OAuth.
 * Claude registers itself (dynamic client registration), sends the person to /oauth/authorize, where
 * they sign in with Google as in the app (ALLOWED_EMAILS applies) and approve; Claude then gets a token.
 * Nothing is stored per client: client ids and tokens are signed with SESSION_SECRET.
 * Used sign-in codes are recorded in D1 so each works only once.
 */
/** Paths this handler answers; the Worker sends them here. */
export const MCP_PATHS = /^\/(mcp|oauth\/.*|\.well-known\/oauth-(protected-resource|authorization-server)(\/.*)?)$/;

const ACCESS_TTL = 60 * 60 * 24; // a day
const REFRESH_TTL = 60 * 60 * 24 * 180;
const CODE_TTL = 300;
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const oauthError = (error: string, description: string, status = 400) => json({ error, error_description: description }, status);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Client = { redirect_uris: string[]; name: string; method: string };
type Who = { email: string; name: string };

export default async (req: Request) => {
  const url = new URL(req.url);
  const origin = url.origin;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() });
  try {
    if (path.startsWith("/.well-known/oauth-protected-resource")) {
      return json({ resource: `${origin}/mcp`, authorization_servers: [origin], bearer_methods_supported: ["header"], resource_name: "Reno HQ" }, 200, cors());
    }
    if (path.startsWith("/.well-known/oauth-authorization-server")) {
      return json({
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
        scopes_supported: ["reno"],
        client_id_metadata_document_supported: true,
      }, 200, cors());
    }
    if (path === "/oauth/register" && req.method === "POST") return await register(req);
    if (path === "/oauth/authorize") return await authorize(req, url);
    if (path === "/oauth/token" && req.method === "POST") return await token(req);
    if (path === "/mcp") return await mcp(req, origin);
    return json({ error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Server error" }, 500);
  }
};

const cors = () => ({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" });

// ---------- OAuth ----------

const okRedirect = (u: unknown) => {
  try {
    const x = new URL(String(u));
    return x.protocol === "https:" || (x.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(x.hostname));
  } catch {
    return false;
  }
};

async function register(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
  if (!uris.length || !uris.every(okRedirect)) return oauthError("invalid_redirect_uri", "redirect_uris must be https URLs");
  const method = ["client_secret_post", "client_secret_basic"].includes(String(b.token_endpoint_auth_method)) ? String(b.token_endpoint_auth_method) : "none";
  const name = String(b.client_name || "Claude").slice(0, 80);
  const client_id = auth.signToken("client", { redirect_uris: uris, name, method }, 60 * 60 * 24 * 3650);
  return json({
    client_id,
    ...(method !== "none" ? { client_secret: clientSecret(client_id), client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: method,
  }, 201, cors());
}

type Resolved = { client: Client } | { error: string };

/**
 * A client is either one we registered (a signed client id) or, with Client ID Metadata Documents
 * (Claude's default), an https URL that serves the client's details as JSON.
 * If that document can't be read (claude.ai can block automated requests), a return address on the
 * same site as the client's URL is accepted: whoever controls the site controls both, and PKCE plus
 * the consent page still protect the sign-in.
 */
async function resolveClient(clientId: string, redirectUri = ""): Promise<Resolved> {
  if (!clientId) return { error: "Claude didn't say which app is connecting (no client_id)." };
  if (!/^https:\/\//.test(clientId)) {
    const c = auth.readToken<Client>("client", clientId);
    return c ? { client: c } : { error: "The app's registration isn't valid here (it may be from an earlier setup of this site)." };
  }
  let u: URL;
  try { u = new URL(clientId); } catch { return { error: "The app's address isn't a valid URL." }; }
  // Public web addresses only.
  if (u.port || u.username || /^[\d.]+$|:|^localhost$|\.local$|\.internal$/i.test(u.hostname)) return { error: `The app's address (${u.hostname}) isn't a public website.` };
  let problem = "";
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(5000), headers: { Accept: "application/json" } });
    const text = r.ok ? await r.text() : "";
    if (!r.ok) problem = `${u.hostname} answered HTTP ${r.status}`;
    else if (text.length > 64 * 1024) problem = "its details were too large";
    else {
      const doc = JSON.parse(text) as Record<string, unknown>;
      const uris = Array.isArray(doc.redirect_uris) ? doc.redirect_uris.map(String) : [];
      if (String(doc.client_id || "").replace(/\/+$/, "") !== clientId.replace(/\/+$/, "")) problem = "its details name a different app";
      else if (!uris.length || !uris.every(okRedirect)) problem = "its details list no valid return address";
      // These clients hold no secret from us; PKCE protects the code exchange.
      else return { client: { redirect_uris: uris, name: String(doc.client_name || u.hostname).slice(0, 80), method: "none" } };
    }
  } catch (e) {
    problem = e instanceof SyntaxError ? `${u.hostname} didn't send readable details` : `couldn't reach ${u.hostname}`;
  }
  let sameSite = false;
  try { sameSite = okRedirect(redirectUri) && new URL(redirectUri).hostname === u.hostname; } catch { /* not a URL */ }
  if (sameSite) {
    console.log(`client metadata not used (${problem}); accepting same-site return address on ${u.hostname}`);
    return { client: { redirect_uris: [redirectUri], name: u.hostname === "claude.ai" ? "Claude" : u.hostname, method: "none" } };
  }
  return { error: `Couldn't check the app's details: ${problem}.` };
}

const clientSecret = (clientId: string) => auth.mac(`client-secret:${clientId}`);

function page(title: string, body: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Reno HQ</title>
<style>body{font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;background:#f6f1ea;color:#2b2622;display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem}
main{background:#fffdf9;border:1px solid #e7ddd0;border-radius:16px;padding:1.6rem;max-width:420px;box-shadow:0 4px 16px rgba(60,40,20,.08)}
h1{font-size:1.3rem;margin:.6rem 0}p{color:#7b7067;line-height:1.5}form{display:flex;gap:.6rem;margin-top:1.2rem}
button,a.btn{font:inherit;font-weight:600;border-radius:10px;padding:.6rem 1.1rem;border:1px solid #e7ddd0;background:#fff;cursor:pointer;color:inherit;text-decoration:none}
button.primary{background:#8a5a3b;border-color:#8a5a3b;color:#fff8ef}</style></head><body><main><img src="/icon-192.png" width="44" height="44" alt="">${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "frame-ancestors 'none'", "X-Frame-Options": "DENY" } });
}

async function authorize(req: Request, url: URL) {
  const p = req.method === "POST" ? new URLSearchParams(await req.text()) : url.searchParams;
  const clientId = p.get("client_id") || "";
  const redirectUri = p.get("redirect_uri") || "";
  const resolved = await resolveClient(clientId, redirectUri);
  // Until the client and redirect are known good, show the error here rather than redirecting anywhere.
  const cant = (why: string) => {
    console.log(`authorize refused: ${why} client_id=${clientId.slice(0, 120)} redirect_uri=${redirectUri}`);
    return page("Can't connect", `<h1>Can't connect</h1><p>${esc(why)}</p><p>Remove the connector in Claude and add it again. If this keeps happening, send this message to whoever set up Reno HQ.</p>`, 400);
  };
  if ("error" in resolved) return cant(resolved.error);
  const client = resolved.client;
  if (!client.redirect_uris.includes(redirectUri)) return cant(`The return address (${redirectUri || "none"}) isn't one this app registered.`);
  const back = (q: Record<string, string>) => {
    const to = new URL(redirectUri);
    for (const [k, v] of Object.entries(q)) to.searchParams.set(k, v);
    if (p.get("state")) to.searchParams.set("state", p.get("state")!);
    return new Response(null, { status: 302, headers: { Location: to.toString(), "Cache-Control": "no-store" } });
  };
  if (p.get("response_type") !== "code") return back({ error: "unsupported_response_type" });
  const challenge = p.get("code_challenge") || "";
  if (!challenge || (p.get("code_challenge_method") || "plain") !== "S256") return back({ error: "invalid_request", error_description: "PKCE with S256 is required" });

  const user = auth.getUser(req);
  if (!user) {
    // Sign in with Google in the app, then come straight back here.
    const here = `/oauth/authorize?${new URLSearchParams([...p.entries()].filter(([k]) => k !== "decision")).toString()}`;
    return new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": auth.nextCookie(here), "Cache-Control": "no-store" } });
  }

  if (req.method === "POST") {
    // The session cookie is SameSite=Lax, so this POST can only come from our own consent page.
    if (p.get("decision") !== "allow") return back({ error: "access_denied" });
    const code = auth.signToken("code", { cid: createHash("sha256").update(clientId).digest("base64url"), ru: redirectUri, ch: challenge, email: user.email, name: user.name, jti: crypto.randomUUID() }, CODE_TTL);
    return back({ code });
  }

  const hidden = [...p.entries()].map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
  return page("Connect Claude", `<h1>Connect ${esc(client.name)} to Reno HQ?</h1>
<p>Signed in as <b>${esc(user.name)}</b> (${esc(user.email)}). ${esc(client.name)} will be able to read and change your renovation plans: home details, rooms, ideas and worries, to-dos, spending, interior designers, contacts and the inbox.</p>
<form method="post" action="/oauth/authorize">${hidden}<button class="primary" name="decision" value="allow">Allow</button><button name="decision" value="deny">Cancel</button></form>`);
}

async function token(req: Request) {
  const type = req.headers.get("content-type") || "";
  const p = type.includes("application/json")
    ? new URLSearchParams(Object.entries((await req.json().catch(() => ({}))) as Record<string, string>).map(([k, v]) => [k, String(v)]))
    : new URLSearchParams(await req.text());
  let clientId = p.get("client_id") || "";
  let secret = p.get("client_secret") || "";
  const basic = (req.headers.get("authorization") || "").match(/^Basic\s+(.+)$/i);
  if (basic) {
    const [id, s] = Buffer.from(basic[1], "base64").toString().split(":").map(decodeURIComponent);
    clientId ||= id;
    secret ||= s;
  }
  // A URL client (CIMD) holds no secret; its code and refresh token are bound to that exact client id,
  // so there's nothing more to check here (and no need to fetch its details again).
  const resolved: Resolved = /^https:\/\//.test(clientId) ? { client: { redirect_uris: [], name: "", method: "none" } } : await resolveClient(clientId);
  const client = "client" in resolved ? resolved.client : null;
  if (!client) return oauthError("invalid_client", "Unknown client", 401);
  if (client.method !== "none" && secret !== clientSecret(clientId)) return oauthError("invalid_client", "Wrong client secret", 401);
  const cid = createHash("sha256").update(clientId).digest("base64url");

  let who: Who;
  if (p.get("grant_type") === "authorization_code") {
    const c = auth.readToken<{ cid: string; ru: string; ch: string; email: string; name: string; jti: string }>("code", p.get("code") || "");
    if (!c || c.cid !== cid) return oauthError("invalid_grant", "The code is invalid or has expired");
    if (p.get("redirect_uri") && p.get("redirect_uri") !== c.ru) return oauthError("invalid_grant", "redirect_uri doesn't match");
    const verifier = p.get("code_verifier") || "";
    if (createHash("sha256").update(verifier).digest("base64url") !== c.ch) return oauthError("invalid_grant", "PKCE check failed");
    // Each code works once.
    if (!(await claimOnce(`code/${c.jti}`))) return oauthError("invalid_grant", "The code was already used");
    who = { email: c.email, name: c.name };
  } else if (p.get("grant_type") === "refresh_token") {
    const r = auth.readToken<{ cid: string; email: string; name: string }>("refresh", p.get("refresh_token") || "");
    if (!r || r.cid !== cid) return oauthError("invalid_grant", "The refresh token is invalid or has expired");
    who = { email: r.email, name: r.name };
  } else {
    return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token");
  }
  if (!auth.isAllowed(who.email)) return oauthError("invalid_grant", `${who.email} is no longer allowed`);
  return json({
    access_token: auth.signToken("access", { email: who.email, name: who.name }, ACCESS_TTL),
    token_type: "Bearer",
    expires_in: ACCESS_TTL,
    refresh_token: auth.signToken("refresh", { cid, email: who.email, name: who.name }, REFRESH_TTL),
    scope: "reno",
  }, 200, cors());
}

// ---------- MCP (streamable HTTP, stateless, JSON responses) ----------

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method?: string; params?: Record<string, unknown> };

async function mcp(req: Request, origin: string) {
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const t = auth.readToken<Who>("access", bearer);
  if (!t || !auth.isAllowed(t.email)) {
    return json({ error: "invalid_token", error_description: "Sign in to connect" }, 401, {
      ...cors(),
      "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
    });
  }
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST", ...cors() } });
  const body = await req.json().catch(() => null);
  if (!body) return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400, cors());
  const msgs: Rpc[] = Array.isArray(body) ? body : [body];
  const replies = (await Promise.all(msgs.map((m) => handle(m, { email: t.email, name: t.name })))).filter(Boolean);
  if (!replies.length) return new Response(null, { status: 202, headers: cors() });
  return json(Array.isArray(body) ? replies : replies[0], 200, cors());
}

async function handle(m: Rpc, who: Who) {
  if (m.id === undefined || m.id === null) return null; // notifications need no reply
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: m.id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: m.id, error: { code, message } });
  switch (m.method) {
    case "initialize": {
      const asked = String(m.params?.protocolVersion || "");
      return ok({
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "reno-hq", title: "Reno HQ", version: "1.0.0" },
        instructions: [
          "Reno HQ is a couple's shared home renovation planner (Singapore, amounts in S$): home details, rooms and renovation ideas, worries about each part of a room, to-dos, spending, interior designers (IDs) they've contacted, a buy list of furniture and appliances, contacts and an inbox of saved TikTok/Instagram posts.",
          "Call get_overview first for rooms, sections, totals and today's date. Use find to look things up and get ids before updating.",
          "save_* tools create when no id is given and otherwise change only the fields sent. Resolve relative dates against today's date.",
          "To render a room from an idea and a photo: the person shares the picture to Reno HQ from their phone (it lands in the inbox as a \"photo\" post); find it with find (collection inbox), attach it with add_idea_photo, then start render_room and check on it with render_status.",
          "Pictures pasted into the chat can't be passed to these tools. To add one (e.g. the floor plan discussed with an ID, a quotation, a photo of a product or idea), call upload_link for the item and give the person the link: they open it and pick or paste the picture. If you can read the picture's file yourself (e.g. a file on disk), POST its bytes to the link with its Content-Type instead. Check with find afterwards.",
          "When the person says they contacted, met or got a quote from an interior designer, check find (collection designers) for the firm first, then save_designer with the details and a log entry describing what happened; set nextStep and followUp when there is one. When they share a Wispr Flow note of a meeting with an ID (link, summary, transcript), save it with save_designer wisprNote.",
          "When the person raises a worry about part of a room (e.g. the bed, floor, a window) or asks to keep what you worked out together, check find (collection worries, with the room) first, then save_worry with the room, the part, the worry in their words and a short summary of the answer and fixes; update the existing one instead of adding a duplicate. Mark it sorted only when they say they're happy with it.",
          "Questions to ask interior designers live in one standing list, not in to-dos: read home.idQuestions in get_overview, and add to it with update_home (send the full list back).",
          "Our needs and wants for the home live in one brief for interior designers, by room: read home.brief (and home.briefSummary, the key facts at its top) in get_overview, and change it with update_home (send the full list back). Mark the budget private.",
          "When the person decides on, prices or buys a piece of furniture or an appliance, check find (collection products) first, then save_product with what they said (brand, model, specs, supplier, price, status).",
          "Each room has a checklist of decisions (Fan, Bed frame, Curtains…), each ticked, struck out or open, with types to choose between. When the person says they will or won't have something in a room, or picks or rules out a type, update it with save_checklist_item (room + title finds the item). To help them decide, an item can hold questions with what to consider; save their answers there too, in their words.",
          "Write like a sticky note: every text field is at most 3 short \"- \" bullets (a few words each) or one short line. No intro, background, sources, dates or caveats; don't repeat the title or what another field says. Exception: a Wispr note's summary and transcript are saved in full, as given.",
          "Confirm before delete_item. Reply with a short summary of what was saved.",
        ].join("\n"),
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS.map(({ run, ...t }) => t) });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === m.params?.name);
      if (!tool) return err(-32602, `Unknown tool: ${String(m.params?.name)}`);
      try {
        const result = await tool.run((m.params?.arguments as Record<string, unknown>) || {}, { ...who, origin });
        return ok({ content: [{ type: "text", text: JSON.stringify(result, null, 1) }] });
      } catch (e) {
        if (!isUserError(e)) console.error(e);
        return ok({ isError: true, content: [{ type: "text", text: isUserError(e) ? e.message : "Something went wrong saving that. Please try again." }] });
      }
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return err(-32601, `Method not found: ${m.method}`);
  }
}
