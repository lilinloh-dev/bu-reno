# Reno HQ

A private web app for planning a home renovation together: home details and plans, room-by-room
ideas, AI room renders, a to-do list, spending, and an inbox for TikTok / Instagram finds.

Built with React + Vite on Cloudflare: one Worker serves the app, its API and the Claude connector,
with data in D1 (Cloudflare's database), photos in R2 and AI renders run as a Workflow. All of it fits
in Cloudflare's free tier for a couple's project. Your data lives in your Cloudflare account. Nothing
personal is kept in this repository.

## What's in it

| Tab | What it does |
| --- | --- |
| **Home** | Address, flat type, floor area, key facts, links, contacts, plans and documents. Pick which image is the floor plan used for renders. Backup download / import lives here too. |
| **Rooms** | Ideas grouped by room, each with photos, details, motivation, worries, things still to decide, a status (considering / decided / dropped) and a source link. **Render room** turns the chosen ideas, their photos and the floor plan into an image, which you can then refine with follow-up instructions. |
| **To-do** | Checklist in sections, with due dates, owner and notes. |
| **IDs** | Log every interior designer you contact: date and channel, how you found them, meetings, quote (with photos of the quotation), scope, timeline, payment terms, warranty, CaseTrust / HDB licence, rating, pros and cons, next step with a follow-up date, and a dated log of each conversation. Quotes are compared side by side. |
| **Spend** | Budget, committed vs paid, breakdown by category, per-item records with deposits. |
| **Inbox** | Paste or share a link. TikTok and YouTube links pull in the caption and cover image automatically. Add screenshots, get an AI-suggested idea, and turn it into an idea in one tap. |

## Deploying to Cloudflare

1. Create a free account at <https://dash.cloudflare.com/sign-up>.
2. Switch on R2 (photo storage): in the dashboard, **R2 Object Storage → Get started**. Cloudflare may
   ask for a card even on the free tier (10 GB free; this app uses a tiny fraction).
3. **Workers & Pages → Create → Import a repository**, connect GitHub and pick this repository.
   - Project name: `bu-reno` (it must match `name` in `wrangler.jsonc`).
   - Build command: `npm run build`. Deploy command: `npx wrangler deploy`.
   - Deploy. The first deploy creates the database (`bu-reno`), the photo bucket (`bu-reno-images`)
     and the render workflow; the database tables are created on first use. The site is then at
     `https://bu-reno.<your-subdomain>.workers.dev` (shown on the project page).
4. In the project's **Settings → Build → Branch control**, set the production branch to the branch
   you merge into (currently `claude/exciting-thompson-ey783s`), so every merge goes live.
5. Create a Google sign-in client (free):
   - Go to <https://console.cloud.google.com/apis/credentials> → **Create credentials → OAuth client ID**
     → type **Web application** (or edit the one you already have).
   - Under **Authorised JavaScript origins** add your site address, e.g. `https://bu-reno.you.workers.dev`.
   - Under **Authorised redirect URIs** add the same address followed by `/api/auth/google`, e.g.
     `https://bu-reno.you.workers.dev/api/auth/google`. (Sign-in is a full-page redirect, because
     Google's pop-up ends on a blank page on iPhone.)
   - Copy the **Client ID**.
6. In the project's **Settings → Variables and Secrets**, add each of these as a **Secret**:

   | Name | Value |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | The client ID from step 5 |
   | `ALLOWED_EMAILS` | Comma-separated Google accounts allowed in, e.g. `me@gmail.com,partner@gmail.com` |
   | `SESSION_SECRET` | Any long random string (e.g. from `openssl rand -hex 32`) |
   | `GEMINI_API_KEY` | Optional. From <https://aistudio.google.com/apikey>. Switches on renders and idea suggestions. |
   | `INGEST_TOKEN` | Optional. Any long random string, used by the iPhone share shortcut below. |

7. Open the site and sign in with Google.
8. On the **Home** tab, use **Import file…** to load your backup file (from **Download backup** on the
   old site), photos included.

Only the accounts in `ALLOWED_EMAILS` can sign in; everyone else is rejected by the server, and no
data or image is served without a valid session.

Free plan note: Cloudflare's free plan gives each request only a few milliseconds of processing time.
Everything normally stays within it, but sending many photos to Gemini (renders, idea suggestions) can
go over. If those fail with an "exceeded CPU" or "Worker exceeded resource limits" error, move the
Worker to the Workers Paid plan (about US$5 a month), which lifts the limit.

Optional overrides: `GEMINI_IMAGE_MODEL` (default `gemini-nano-banana-2.1`) and `GEMINI_TEXT_MODEL`
(default `gemini-3.8-flash`).

## Using it from Claude (connector)

The site is also a Claude connector, so you can tell Claude things like "we just WhatsApped Studio Oak,
found them on Qanvast, follow up Friday" or "what's left in the budget?" and it reads and updates the
same data as the app.

1. In Claude: **Settings → Connectors → Add custom connector**.
2. Name it "Reno HQ" and set the URL to your site followed by `/mcp`, e.g.
   `https://bu-reno.you.workers.dev/mcp`. Keep the sign-in method on OAuth; either OAuth client option
   works (Claude's own client, or dynamic registration), and no client ID or secret is needed.
3. Click **Connect**. You'll sign in with Google as in the app (only `ALLOWED_EMAILS` get in) and
   approve the connection. Each of you connects with your own account, so entries show who added them.

What Claude can do: an overview of the whole project; find and search; add or update rooms, ideas,
to-dos, spending, interior designers (including dated contact-log entries) and contacts; save links to
the inbox; update home details; add photos; delete items (it asks first).

Photos: send Claude a photo of a quotation or an inspiration picture and it saves the details, then
gives you an upload link for that item (an idea, an ID's quotation, an inbox post, or the home's plans
and floor plan). Tap it and pick the same photos on your phone; they're saved straight onto the item.
Claude can't pass on photos attached in the chat itself, which is why it's a link. Links work for a day,
need no sign-in (the link itself is the permission, so don't forward it), and stop working if the
person who asked for it is removed from `ALLOWED_EMAILS`. Pictures already on the web (a product page)
Claude can save directly from their address, where the site allows it.

Removing someone from `ALLOWED_EMAILS` cuts off their Claude connection too. Changing `SESSION_SECRET`
disconnects everyone (reconnect from Claude's connector settings).

## Sharing from TikTok / Instagram

- **Android:** open the site in Chrome → menu → **Add to Home screen / Install**. "Reno HQ" then
  appears in the Share sheet of TikTok, Instagram and every other app.
- **iPhone:** iOS doesn't let web apps appear in the Share sheet, so use a Shortcut:
  1. Shortcuts app → **+** → name it "Save to Reno".
  2. Tap **ⓘ → Show in Share Sheet**, accept **URLs** and **Text**.
  3. Add the action **Get Contents of URL**: URL `https://bu-reno.you.workers.dev/api/inbox`,
     Method **POST**, Header `Authorization` = `Bearer <your INGEST_TOKEN>`, Request Body **JSON**
     with a field `text` set to **Shortcut Input**.
  4. In TikTok / Instagram: **Share → Save to Reno**.
- Or just paste the link into the Inbox tab.

What the app can see from a link: TikTok and YouTube publish the caption and cover image for public
posts, so those arrive automatically. Instagram publishes neither, so an Instagram link arrives as a
bare link. For any post, add a few screenshots of the moments you care about: screenshots are what
the idea suggestion and the renders actually look at.

## Running locally

```bash
npm install
```

```bash
npm run dev
```

Locally a "Local dev sign-in" button replaces Google sign-in; it never exists on the deployed site.
First create a file called `.dev.vars` (it is git-ignored) with:

```
DEV=true
DEV_LOGIN_EMAIL=you@example.com
SESSION_SECRET=dev-only-secret
```

`npm run dev` builds the app and runs it with `wrangler dev` at <http://localhost:8787>, with a local
database, photo bucket and workflows under `.wrangler/`. For hot reload while working on the app, run
`npx wrangler dev` and `npm run dev:ui` side by side and open the Vite address.

## How it's put together

- `src/` – the React app. `store.ts` holds state and talks to the API; `views/` has one file per tab.
- `server/index.ts` – the Cloudflare Worker: sends `/api/*` and the connector's paths to their handlers,
  serves the app for everything else, and runs renders as a Workflow (`RenderWorkflow`).
- `server/api.mts` – the whole JSON API under `/api/*` (auth, data, images, inbox, import, renders).
- `server/mcp.mts` – the Claude connector: MCP at `/mcp`, plus the OAuth sign-in it uses
  (`/oauth/*`, `/.well-known/*`). Its tools are in `server/lib/tools.mts`; `server/lib/photos.mts` has
  its photo upload links and the page they open (`/api/photos/<link>`).
- `server/lib/` – storage (`store.mts`: one D1 row per item, merged inside the database, so two people
  saving at once can't overwrite each other; photos in R2), auth (Google ID token → signed session
  cookie), Gemini client, render brief builder.
- `wrangler.jsonc` – the Worker's settings: static assets, database, bucket and workflow.
