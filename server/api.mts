import * as auth from "./lib/auth.mts";
import * as db from "./lib/store.mts";
import { createRender, RenderError } from "./lib/render.mts";
import { addPhotoToInbox, addToInbox, fetchPage, IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_PDF_BYTES, publicUrl, storeRemoteImage } from "./lib/inbox.mts";
import { handleUpload } from "./lib/upload.mts";
import * as board from "./lib/board.mts";
import { generateJson, hasGemini, imageModel, type Part } from "./lib/gemini.mts";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
const fail = (status: number, error: string) => json({ error }, status);


export default async (req: Request) => {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const route = `${req.method} ${parts[0] || ""}`;
  try {
    // ---- public routes ----
    // Upload links from the connector carry their own signed grant.
    if (parts[0] === "upload" && parts[1]) return handleUpload(req, parts[1]);
    if (route === "GET config") return json(auth.publicConfig());
    if (req.method === "POST" && parts[0] === "auth") {
      if (parts[1] === "google") {
        // Google posts here as a full-page redirect (ux_mode "redirect"), which works where its
        // pop-up flow doesn't: iPhone home-screen apps and in-app browsers end on a blank page.
        // Signing in to connect Claude? Go back to the connector's consent page afterwards.
        const next = auth.nextPath(req);
        const back = (error?: string, cookie?: string) => {
          const h = new Headers({ Location: error ? `/?signin_error=${encodeURIComponent(error)}` : next || "/", "Cache-Control": "no-store" });
          if (cookie) h.append("Set-Cookie", cookie);
          if (next) h.append("Set-Cookie", auth.clearNextCookie());
          return new Response(null, { status: 303, headers: h });
        };
        const form = new URLSearchParams(await req.text());
        const credential = form.get("credential");
        if (!credential) return back("Google didn't send a sign-in. Please try again.");
        // Double-submit check: Google's script sets this cookie on our site and echoes it in the form.
        const csrf = form.get("g_csrf_token");
        const csrfCookie = (req.headers.get("cookie") || "").match(/(?:^|;\s*)g_csrf_token=([^;]+)/)?.[1];
        if (!csrf || csrf !== csrfCookie) return back("Sign-in check failed. Please try again.");
        try {
          return back(undefined, auth.sessionCookie(await auth.verifyGoogle(credential)));
        } catch (e) {
          return back(e instanceof Error ? e.message : "Sign-in failed");
        }
      }
      if (parts[1] === "dev") {
        const user = auth.devUser();
        if (!user) return fail(404, "Not available");
        return json({ user }, 200, { "Set-Cookie": auth.sessionCookie(user) });
      }
      if (parts[1] === "logout") return json({ ok: true }, 200, { "Set-Cookie": auth.clearCookie() });
    }

    // ---- the shared mood board: anyone with the link, read-only ----
    if (req.method === "GET" && parts[0] === "board" && parts[1]) {
      const share = await board.shareFor(parts[1]);
      const nope = { "X-Robots-Tag": "noindex" };
      if (!share) return json({ error: "This link has been turned off" }, 404, nope);
      if (parts.length === 2) return json(await board.sharedBoard(share), 200, nope);
      // Only the photos of ideas on the board and our 360° designs, never any other upload.
      if (parts[2] === "img" && db.validId(parts[3]) && parts.length === 4 && (await board.sharesImage(share, parts[3]))) {
        const img = await db.getImage(parts[3]);
        if (img && img.type.startsWith("image/")) {
          return new Response(img.bytes, { headers: { "Content-Type": img.type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", ...nope } });
        }
      }
      return fail(404, "Not found");
    }

    // ---- share shortcut: token OR signed-in user ----
    const user = auth.getUser(req);
    if (route === "POST inbox" && parts.length === 1) {
      if (!user && !auth.hasIngestToken(req)) return fail(401, "Unauthorized");
      // A photo shared straight from the phone (the share shortcut sends the file as the body).
      const type = (req.headers.get("content-type") || "").split(";")[0];
      if (type.startsWith("image/")) {
        if (!IMAGE_TYPES.includes(type)) return fail(415, "Only JPEG, PNG, WebP or GIF images");
        const bytes = await req.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) return fail(413, "Image is empty or too large");
        return json(await addPhotoToInbox(bytes, type, user?.name || "Shared", url.searchParams.get("note") || ""));
      }
      return json(await addToInbox((await req.json()) as Record<string, string>, user?.name || "Shared"));
    }

    if (!user) return fail(401, "Unauthorized");

    // ---- signed-in routes ----
    if (route === "GET state") {
      return json({ user, ...(await db.getState()), ai: { ready: hasGemini(), imageModel: imageModel() } });
    }

    if (parts[0] === "board-share" && parts.length === 1) {
      if (req.method === "GET") return json({ share: await board.getShare() });
      if (req.method === "PUT") return json({ share: await board.saveShare((await req.json()) as Parameters<typeof board.saveShare>[0], user.name) });
      if (req.method === "DELETE") { await board.stopShare(); return json({ share: null }); }
    }

    if (parts[0] === "home" && req.method === "PUT") {
      return json(await db.patchHome((await req.json()) as Record<string, unknown>));
    }

    if (parts[0] === "c" && db.isCollection(parts[1] || "") && db.validId(parts[2])) {
      const col = parts[1] as db.Collection;
      if (req.method === "PUT") {
        const body = (await req.json()) as db.Item;
        return json(await db.upsert(col, { ...body, id: parts[2] }));
      }
      if (req.method === "DELETE") {
        await db.remove(col, parts[2]);
        return json({ ok: true });
      }
    }

    if (parts[0] === "img") {
      if (req.method === "POST") {
        const type = (req.headers.get("content-type") || "").split(";")[0];
        const pdf = type === "application/pdf", glb = type === "model/gltf-binary";
        if (!IMAGE_TYPES.includes(type) && !pdf && !glb) return fail(415, "Only JPEG, PNG, WebP or GIF images, PDFs, or GLB models");
        const bytes = await req.arrayBuffer();
        if (pdf && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return fail(415, "That file isn't a PDF");
        if (glb && new TextDecoder().decode(bytes.slice(0, 4)) !== "glTF") return fail(415, "That file isn't a GLB model");
        if (!bytes.byteLength || bytes.byteLength > (pdf || glb ? MAX_PDF_BYTES : MAX_IMAGE_BYTES)) return fail(413, glb ? "Model is empty or over 30 MB" : pdf ? "PDF is empty or over 30 MB" : "Image is empty or too large");
        const wanted = url.searchParams.get("id");
        const id = db.validId(wanted) ? wanted : db.newId();
        await db.putImage(id, bytes, type);
        return json({ id });
      }
      if (db.validId(parts[1])) {
        if (req.method === "GET") {
          const img = await db.getImage(parts[1]);
          if (!img) return fail(404, "Not found");
          return new Response(img.bytes, {
            headers: {
              "Content-Type": img.type, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
              ...(img.type === "application/pdf" ? { "Content-Disposition": "inline" } : {}),
            },
          });
        }
        if (req.method === "DELETE") {
          await db.deleteImage(parts[1]);
          return json({ ok: true });
        }
      }
    }

    // ---- furniture from a shop's page: its text, and a photo from it. No AI. ----
    if ((route === "POST page" || route === "POST page-image") && parts.length === 1) {
      const link = publicUrl(((await req.json()) as { url?: string }).url);
      if (!link) return fail(400, "That doesn't look like a web link");
      if (parts[0] === "page-image") {
        const id = await storeRemoteImage(link.href);
        return id ? json({ id }) : fail(422, "Couldn't save that photo");
      }
      try {
        const page = await fetchPage(link);
        // Someone else's page: sent as plain text so it can never run as ours.
        return new Response(page.bytes, { headers: {
          "Content-Type": "text/plain", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'", "Cache-Control": "no-store",
          "X-Page-Url": page.url, "X-Page-Charset": page.charset,
        } });
      } catch (e) {
        return fail(422, e instanceof Error && e.name === "Error" ? e.message : "The shop's site didn't answer");
      }
    }

    if (route === "POST render") {
      try {
        return json(await createRender((await req.json()) as Record<string, unknown>, user.name));
      } catch (e) {
        if (e instanceof RenderError) return fail(400, e.message);
        throw e;
      }
    }

    if (route === "POST inbox" && parts[2] === "analyze" && db.validId(parts[1])) {
      return json(await analyzeInboxItem(parts[1]));
    }

    if (route === "POST products" && parts[2] === "types" && db.validId(parts[1])) {
      return json(await productTypes(parts[1]));
    }

    if (route === "POST import") {
      const b = (await req.json()) as { home?: Record<string, unknown>; collections?: Record<string, db.Item[]> };
      if (b.home) await db.patchHome(b.home);
      // Report what was actually saved so the app never claims an import that didn't happen.
      let saved = 0, skipped = 0;
      for (const [col, items] of Object.entries(b.collections || {})) {
        if (!Array.isArray(items)) continue;
        if (!db.isCollection(col)) { skipped += items.length; continue; }
        // Adds and updates only; nothing already in the app is deleted.
        const ok = items.filter((i) => db.validId(i?.id));
        await Promise.all(ok.map((i) => db.upsert(col, i)));
        saved += ok.length;
        skipped += items.length - ok.length;
      }
      return json({ ok: true, saved, skipped });
    }

    return fail(404, "Not found");
  } catch (e) {
    console.error(e);
    return fail(500, e instanceof Error ? e.message : "Server error");
  }
};

async function analyzeInboxItem(id: string) {
  const [item, rooms] = await Promise.all([db.getItem("inbox", id), db.getCollection("rooms")]);
  if (!item) throw new Error("Inbox item not found");
  const input: Part[] = [{
    type: "text",
    text: [
      "A couple renovating their flat saved this social media post as inspiration.",
      "From the caption, their note and the attached screenshots, work out the single renovation idea they most likely want to keep.",
      `Rooms in their flat: ${rooms.map((r) => r.name).join(", ")}.`,
      `Post link: ${item.url}`,
      item.title ? `Caption: ${item.title}` : "",
      item.note ? `Their note: ${item.note}` : "",
      "Write plainly and concretely. Leave a field empty rather than inventing detail the post does not show.",
    ].filter(Boolean).join("\n"),
  }];
  for (const imgId of ((item.images as string[]) || []).slice(0, 8)) {
    const img = await db.getImage(imgId);
    if (img) input.push({ type: "image", mime_type: img.type, data: Buffer.from(img.bytes).toString("base64") });
  }
  const str = (description: string) => ({ type: "string", description });
  const suggestion = await generateJson<Record<string, string>>(input, {
    type: "object",
    properties: {
      room: str("Best matching room name, copied exactly from the list"),
      title: str("Short name of the idea, 2 to 5 words"),
      details: str("What it is: materials, dimensions, mechanism, placement"),
      motivation: str("Why it is appealing"),
      worries: str("Practical downsides or risks to check"),
      pending: str("Open questions to decide before committing"),
    },
    required: ["room", "title", "details"],
  });
  return db.upsert("inbox", { id, suggestion });
}

/** Ask Gemini for the main types of a buy-list item, each with sticky-note pros and cons. */
async function productTypes(id: string) {
  if (!hasGemini()) throw new Error("GEMINI_API_KEY is not set in Cloudflare yet");
  const item = await db.getItem("products", id);
  if (!item) throw new Error("Item not found");
  const known = ((item.types as { name: string }[] | undefined) || []).map((t) => t.name);
  const input: Part[] = [{
    type: "text",
    text: [
      "A couple renovating an HDB flat in Singapore is choosing this item for their home.",
      `Item: ${item.name}${item.kind ? ` (${item.kind})` : ""}`,
      item.specs ? `What they want from it: ${String(item.specs).replace(/\n/g, "; ")}` : "",
      known.length ? `Keep these types in the list: ${known.join(", ")}.` : "",
      "List the 3 to 6 main types of this item sold in Singapore to choose between.",
      "Format: bullet points only, 3 max for pros and 3 max for cons, a few words each.",
      "Just the answer: no intro, background, caveats or summary. Don't repeat the type name in its bullets.",
      "Start each bullet with its category and a colon, one of: Cost, Space, Performance, Upkeep, Install, Look, Other. E.g. \"Cost: Cheap\", \"Space: Takes floor\".",
    ].filter(Boolean).join("\n"),
  }];
  const bullets = (d: string) => ({ type: "array", items: { type: "string" }, maxItems: 3, description: d });
  const out = await generateJson<{ types: { name: string; pros: string[]; cons: string[] }[] }>(input, {
    type: "object",
    properties: {
      types: {
        type: "array",
        items: {
          type: "object",
          properties: { name: { type: "string", description: "Type name, 1 to 4 words" }, pros: bullets("Pros, e.g. \"Cost: Cheap\""), cons: bullets("Cons, e.g. \"Upkeep: Filter changes\"") },
          required: ["name", "pros", "cons"],
        },
      },
    },
    required: ["types"],
  });
  const clean = (l: unknown) => (Array.isArray(l) ? l.map((x) => String(x).trim()).filter(Boolean).slice(0, 3) : []);
  const types = (out.types || []).filter((t) => t?.name).slice(0, 6).map((t) => ({ name: String(t.name).trim(), pros: clean(t.pros), cons: clean(t.cons) }));
  if (!types.length) throw new Error("Gemini returned no types");
  return db.upsert("products", { id, types });
}
