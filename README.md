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
| **Home** | Address and a map with a pin on our block (movable to the exact spot), flat type, floor area, key facts, links, contacts, **maintenance** (tasks with how often each comes round and habits that prevent trouble, filtered by frequency, area or room, with the exact places highlighted on the floor plan; the starting list and places are in `src/maintenance.ts`), plans and documents (images or PDFs; a PDF's card shows its first page and opens the PDF), sorted into folders you name. Pick which image or PDF is the floor plan used for renders. Backup download / import lives here too. |
| **Rooms** | Each room has a **checklist** of decisions (Fan, Bed frame, Curtains…): tick an item to choose between its types (ceiling fan, standing fan…), strike it out if you won't have one (its types are struck out too). Start from a suggested list for that kind of room, or add your own items and types; each item can hold **questions to help you decide**, with your answers and the type each one points to; a ticked type can go straight onto the furniture list. Under it, the room's confirmed furniture. Ideas grouped by room, each with photos, details, motivation, worries, things still to decide, a status (considering / decided / dropped) and a source link. **Worries** sit under each room's ideas, grouped by part of the room (Bed, Floor, Wardrobe…): the worry, the answer and fixes you found (e.g. from a Claude chat), open or sorted, and optionally the idea it's about. **Render room** turns the chosen ideas, their photos and the floor plan into an image, which you can then refine with follow-up instructions. Each room also shows the HDB show-flat virtual tour, and **Walk through in 360°** opens a 360° walk-through of the flat (drag to look around, arrows to walk between rooms). **Render 360°** redesigns a room's six 360° photos with the chosen ideas, and the walk-through then shows your design, with a switch back to the room as handed over. **Compare** lays the design over the room as handed over, turning with it as you look around: **Fade** blends the two with a slider, **Split** shows the original left and the design right of a line you drag. In the walk-through, **📏 Sizes** draws each room's length and breadth on the floor (wall-to-wall lines in the bedrooms and living room, a size label in the smaller areas; positions in `src/floor.ts`), and **📐 Plan** shows the floor plan with each room's width and depth (from HDB's dimensioned plan, in `src/plan.ts`). Tour photos live in `public/tour/<room id>/`; room links and the photo layout are in `src/tour.ts`. **🧊 3D view** (by each room's name) and **🧊 Whole flat in 3D** (under the floor plan) show the flat in 3D, measured from a SketchUp model of HDB's plan: walls, doors and windows at their real sizes, each room's floor finish, and furniture. **✋ Arrange** lets you drag furniture around a room, turn it, and place confirmed Buy list items (Decided, Ordered or Delivered) at their real size (from the item's size, or W × D × H typed in); the layout is saved in the home details (`layout3d`) so you both see it. Look at one room as a doll's house, from above or standing in it, or the whole flat with low or full walls. **📌 Update layout in mood board** saves the layout as a new version (`src/layouts.ts`); the mood board shows each version with its changes on the plan. **☀️ Sunlight** shows which windows the sun shines into by day and time (`src/sun3d.ts`), **🚶 Routine** plays the morning with two animated figures using the furniture (`src/routine3d.ts`), **2D plan** shows the flat straight down, **🪟 Window view** stands you at a window looking out at the estate from our own storey (`src/estate3d.ts`; blocks traced from OneMap, the rest from HDB's site plan), tapping a door, drawer or curtain opens it, and holding on a piece shows its Buy list details. **Walk through** puts you inside at eye level, with a small map in the corner, to walk from room to room (drag to look; W A S D, arrow keys or the on-screen stick to move; Shift to go faster), stopped by walls and furniture, with a plan showing where you are (`src/walk3d.ts`). The measurements are in `src/model3d.ts` (the SketchUp file itself isn't kept in the repository). **✨ Render this view** (or P) turns the 3D view, from wherever you've stopped, into a photorealistic picture kept under the room's renders. **Mood board** (switch at the top of the tab) lays every idea and its photos around the floor plan, and **Create share link** gives a read-only page for your interior designers (no sign-in, always up to date) with everything the board shows: ideas, map (block only, no unit number), the flat in 3D, layout versions and your 360° designs. They can look but not change anything (prices are hidden unless you untick it, and the map can be hidden; tick "Keep off the mood board" on an idea to leave it out). **Stop sharing** or **New link** turns the old link off. |
| **To-do** | Checklist in sections, with due dates, owner and notes. |
| **IDs** | **❓ Questions to ask** keeps one list of questions to open at every ID meeting. Log every interior designer you contact: date and channel, how you found them, meetings, quote (with photos of the quotation), scope, timeline, payment terms, warranty, CaseTrust / HDB licence, rating, pros and cons, next step with a follow-up date, a dated log of each conversation, and PDFs of Wispr summaries and transcripts. Quotes are compared side by side. |
| **Rooms → Furniture** | (Was the Buy list tab.) Furniture and appliances: photos, type, room, brand and model, specs and features (one per line), size, colour, supplier and product link, the price range seen while shopping around, the actual price and quantity, delivery date, warranty, dislikes and notes. Status runs considering → decided → ordered → delivered (or dropped), each marked a necessity or optional. Cards or a table with a total; tiles show what's decided, what's bought and which necessities are still undecided. **Add to Spending** turns an item into a Spend record and keeps its amount in step with the price. **Import our appliance list** loads the starter list from our old budget spreadsheet. **🛒 From online** (also in the 3D view) reads a shop's link or pasted product details, builds a 3D model at the exact size and suggests spots for it in the flat, with a 3D CAD file to download; **🧊 3D model** on a card does the same for an item already listed. It works by rules in the browser and uses no AI credits. |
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
   you merge into (currently `main`), so every merge goes live.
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
worries about each part of a room (e.g. "save this to the Master Bedroom worries under Bed"), to-dos, spending, interior designers (including dated contact-log entries), furniture and appliances on the buy list (with a photo from a public image link) and contacts; save links to
the inbox; update home details; delete items (it asks first); attach photos to an idea from an inbox post or a public image link; start a render of a room (360° or a single image) and check on it. Claude can't take an image pasted into the chat, so share the picture to Reno HQ from your phone first (below): "add the laundry screenshot I just shared to the laundry wall idea and render the service yard in 360°".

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
- **Photos and screenshots (iPhone):** make a second Shortcut, "Save photo to Reno": **Show in Share Sheet**
  accepting **Images**; action **Convert Image** to JPEG; action **Get Contents of URL** with URL
  `https://bu-reno.you.workers.dev/api/inbox`, Method **POST**, Header `Authorization` = `Bearer <your INGEST_TOKEN>`,
  Request Body **File** set to the **Converted Image**. In Photos: **Share → Save photo to Reno**. It arrives in the
  Inbox as a "Photo" post, which you (or Claude) can make into an idea or add to one.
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
- `src/library.ts` and `src/data/furniture.json` list the furniture library; its models are in `public/furniture` (credits and how
  to add one in `CREDITS.md` there) and `src/cad3d.ts` loads them.
- `src/readProduct.ts` reads sizes off a shop's page, `src/shapes3d.ts` builds furniture from its measurements and
  `src/autoplace.ts` finds it a spot in the flat (`src/model3d.ts`). None of them use AI.
- `server/index.ts` – the Cloudflare Worker: sends `/api/*` and the connector's paths to their handlers,
  serves the app for everything else, and runs renders as a Workflow (`RenderWorkflow`).
- `server/api.mts` – the whole JSON API under `/api/*` (auth, data, images, inbox, import, renders).
- `server/mcp.mts` – the Claude connector: MCP at `/mcp`, plus the OAuth sign-in it uses
  (`/oauth/*`, `/.well-known/*`). Its tools are in `server/lib/tools.mts`.
- `server/lib/` – storage (`store.mts`: one D1 row per item, merged inside the database, so two people
  saving at once can't overwrite each other; photos in R2), auth (Google ID token → signed session
  cookie), Gemini client, render brief builder.
- `wrangler.jsonc` – the Worker's settings: static assets, database, bucket and workflow.
