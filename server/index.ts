import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import api from "./api.mts";
import mcp, { MCP_PATHS } from "./mcp.mts";
import { failRender, finishTourRender, renderTourFace, runRender, TOUR_FACES } from "./lib/render.mts";
import { getItem } from "./lib/store.mts";

/**
 * The Cloudflare Worker: the app's API (/api/*) and the Claude connector (/mcp, /oauth/*,
 * /.well-known/*). Everything else is the React app, served from static assets (see wrangler.jsonc).
 */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === "/api" || pathname.startsWith("/api/")) return api(req);
    if (MCP_PATHS.test(pathname.replace(/\/+$/, ""))) return mcp(req);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;

/** AI renders take a minute or more, longer than a request should wait, so they run as a workflow. */
export class RenderWorkflow extends WorkflowEntrypoint<Env, { id: string }> {
  async run(event: WorkflowEvent<{ id: string }>, step: WorkflowStep) {
    const id = event.payload.id;
    const kind = await step.do("kind", async () => String((await getItem("renders", id))?.kind || "flat"));
    if (kind === "tour") {
      // A 360° render is six images, one step each: a failed image is retried on its own, and
      // finished ones are kept if the workflow restarts.
      const done: Record<string, string> = {};
      try {
        for (const face of TOUR_FACES) {
          done[face] = await step.do(`face-${face}`, { retries: { limit: 1, delay: "15 seconds" }, timeout: "5 minutes" }, () => renderTourFace(id, face, { ...done }));
        }
        await step.do("finish", () => finishTourRender(id, done).then(() => "done"));
      } catch (e) {
        await step.do("fail", () => failRender(id, e).then(() => "failed"));
      }
      return;
    }
    // runRender records success or failure on the render itself, so one attempt is enough.
    await step.do("render", { retries: { limit: 0, delay: 1000 }, timeout: "10 minutes" }, async () => {
      await runRender(id);
      return "done";
    });
  }
}
