import * as auth from "./lib/auth.mts";
import * as db from "./lib/store.mts";
import { buildPrompt, buildTourPrompt, hasTourPhotos, startRender } from "./lib/render.mts";
import { addToInbox, IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_PDF_BYTES } from "./lib/inbox.mts";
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

    // ---- share shortcut: token OR signed-in user ----
    const user = auth.getUser(req);
    if (route === "POST inbox" && parts.length === 1) {
      if (!user && !auth.hasIngestToken(req)) return fail(401, "Unauthorized");
      return json(await addToInbox((await req.json()) as Record<string, string>, user?.name || "Shared"));
    }

    if (!user) return fail(401, "Unauthorized");

    // ---- signed-in routes ----
    if (route === "GET state") {
      return json({ user, ...(await db.getState()), ai: { ready: hasGemini(), imageModel: imageModel() } });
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
        const pdf = type === "application/pdf";
        if (!IMAGE_TYPES.includes(type) && !pdf) return fail(415, "Only JPEG, PNG, WebP or GIF images, or PDFs");
        const bytes = await req.arrayBuffer();
        if (pdf && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return fail(415, "That file isn't a PDF");
        if (!bytes.byteLength || bytes.byteLength > (pdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES)) return fail(413, pdf ? "PDF is empty or over 30 MB" : "Image is empty or too large");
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

    if (route === "POST render") {
      const b = (await req.json()) as Record<string, unknown>;
      if (!db.validId(b.roomId)) return fail(400, "Pick a room");
      const render: db.Item = {
        id: db.newId(),
        roomId: b.roomId,
        ideaIds: Array.isArray(b.ideaIds) ? b.ideaIds.filter(db.validId) : [],
        note: String(b.note || "").slice(0, 1000),
        aspect: ["16:9", "4:3", "1:1", "3:4", "9:16"].includes(String(b.aspect)) ? b.aspect : "16:9",
        parentImageId: db.validId(b.parentImageId) ? b.parentImageId : undefined,
        status: hasGemini() ? "pending" : "error",
        error: hasGemini() ? "" : "Image generation isn't switched on yet: add GEMINI_API_KEY in Cloudflare. The brief below can be pasted into any image tool meanwhile.",
        by: user.name,
        createdAt: Date.now(),
      };
      if (b.kind === "tour") {
        if (!(await hasTourPhotos(b.roomId))) return fail(400, "This room has no 360° photos to start from");
        Object.assign(render, { kind: "tour", orient: "unit", aspect: "1:1", parentImageId: undefined, faces: [], progress: 0 });
      }
      render.prompt = render.kind === "tour" ? await buildTourPrompt(render) : b.parentPrompt ? String(b.parentPrompt).slice(0, 6000) : await buildPrompt(render);
      const saved = await db.upsert("renders", render);
      // Image generation can take a minute or more: hand it to a background workflow.
      if (render.status === "pending") await startRender(render.id);
      return json(saved);
    }

    if (route === "POST inbox" && parts[2] === "analyze" && db.validId(parts[1])) {
      return json(await analyzeInboxItem(parts[1]));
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
