# Reno HQ — Feature Log
Version 0.1.0 · Last updated 2027-01-02

<!-- Generated from src/data/features.json by `npm run features:md`. Edit the JSON, not this file. -->

## Stack
- Framework: React 18 + Vite 5 (TypeScript)
- Language: TypeScript
- Package manager: npm
- Backend: Cloudflare Worker (single entry, server/index.ts)
- Database: Cloudflare D1 (SQLite), JSON item rows
- File storage: Cloudflare R2
- Background jobs: Cloudflare Workflows
- Hosting: Cloudflare Workers (static assets + Worker)
- Auth: Google Identity Services + signed cookies; own OAuth server for the connector
- AI: Google Gemini (Interactions API)
- Styling: Plain CSS with custom properties (src/styles.css)
- 3D: three.js (loaded only when the 3D view opens)
- Maps: Leaflet + OneMap tiles (loaded only when a map shows)

## Summary
| Category | Count | Live | Partial/Planned |
|---|---|---|---|
| Frontend — Pages & Navigation | 48 | 48 | 0 |
| Frontend — UI & Interactions | 68 | 68 | 0 |
| Frontend — State & Client Storage | 8 | 8 | 0 |
| Authentication & Authorisation | 10 | 10 | 0 |
| Backend — API & Server Logic | 11 | 11 | 0 |
| Backend — MCP / Agent Tools | 20 | 20 | 0 |
| Data & Database | 9 | 9 | 0 |
| Integrations & Third-party Services | 9 | 9 | 0 |
| AI / ML | 4 | 4 | 0 |
| Notifications & Messaging | 4 | 4 | 0 |
| Security & Privacy | 10 | 10 | 0 |
| Performance & Offline | 6 | 6 | 0 |
| Accessibility & Localisation | 5 | 5 | 0 |
| Analytics & Logging | 2 | 2 | 0 |
| Infrastructure & Deployment | 4 | 4 | 0 |
| Developer Tooling & Testing | 7 | 7 | 0 |
| Planned / Partial | 1 | 0 | 1 |
| **Total** | **226** | **225** | **1** |

## Frontend — Pages & Navigation
- **360° walk-through** (`live`, user) — Full-screen 360° viewer of the flat opened from Rooms: room picker, doorway hotspots to walk between rooms, as-handed-over / our design / compare modes. Zoom with the + and − buttons, a pinch, the scroll wheel or the + / - keys.
  Files: `src/views/Tour.tsx`, `src/views/ZoomButtons.tsx`, `src/tour.ts`, `src/pano.ts` · Added 2026-12-10
- **3D view of the flat** (`live`, user) — Full-screen 3D model of the whole flat or one room at a time, measured from a SketchUp model of HDB's 5-room plan: walls, doors and windows at their real sizes, floors from the flat's finishes, low or full walls for the whole flat, doll's-house 3D, from-above and stand-in-it views, clear sizes, furniture from our marked-up plan, and in the master bedroom the Woosa adjustable king bed (no storage) with its curved headboard, upholstered frame and Mysa mattress, modelled from its photo and Woosa's listed sizes. ✋ Arrange drags furniture around a room (kept inside it, with the gaps to each wall), turns, removes or resets it, and places confirmed Buy list items (Decided, Ordered, Delivered) at their real size (sofas are modelled as sofas: base, seat and back cushions per seat, bolster arms on wood side frames or padded arms on legs, coloured from the item's colour and specs; the Samsung RS90F65D3FSS fridge is modelled from its product photos, with its screen, water and ice dispenser, brushed black doors and recessed handles, and stands in the kitchen even while still being considered; tap its doors to swing them open and see the shelves, drawers and door bins (a typical inside, not measured); the Samsung WD12BB944DGBSP washer dryer is modelled the same way and stands in the service yard, its round door opening on the drum; other items are boxes), read from their size or typed in W × D × H, or swaps one in for a rough piece; the layout is saved for both of you. 📏 Measure: tap one end then the other (on a wall, the floor or furniture) to see the distance, with how much is across and how much up; each end snaps to the nearest visible corner or edge of a wall, frame, fixture or furniture, or straight across from the first end (can be switched off); Shift keeps it straight, and measurements last until you change room or close the view. Walk through: walk around the whole flat at eye level from the room you were in (or the entrance), through the doors, stopped by walls and furniture; on a computer the view follows the mouse (a dot marks the middle, where a click opens a door or shows a piece; Esc frees the mouse, a click on the view takes it again; opening a card frees it by itself), or drag, Q / E (turn) and R / F (up, down) to look, W A S D / arrow keys / on-screen stick to move, + and − buttons (or pinch, scroll, + / - keys) to zoom, with a plan showing where you are and which way you face (tap a room to jump there). 📷 Virtual tour opens the show-flat 360° walk-through at the room you're in, and closing it returns to the 3D view. The bar keeps the room picker, Tools » and ✕; Tools » shows or hides the rest. On a phone the tools start hidden, drop down over the model, and tuck away when you touch the model or start a tool, leaving a chip to stop the tool in use. 🏷 Labels (names and sizes in the model) are off until switched on, remembered on the device (reno.3dShowLabels).
  Files: `src/views/Room3D.tsx`, `src/views/ZoomButtons.tsx`, `src/model3d.ts`, `src/walk3d.ts`, `src/snap3d.ts`, `src/furniture3d.ts`, `src/views/Rooms.tsx`, `src/fridge3d.ts`, `src/skins3d.ts`, `src/bed3d.ts`, `src/washer3d.ts` · Added 2026-12-15
- **3D view: 2D plan** (`live`, user) — A flat, straight-down plan of the flat or a room with its furniture: no perspective, no tilting, ceiling fittings and upper cabinets left out. Drag to move, pinch or scroll to zoom. _Was From above._
  Files: `src/views/Room3D.tsx` · Added 2026-12-28
- **3D view: aircon cold air** (`live`, user) — Cold air from the five indoor units, drawn as a teal gradient with a line every metre and moving streaks. It leaves the unit high on the wall and sinks to seat height, stopped by walls, door heads and tall furniture. Reach depends on the unit's size. Moves with the unit in Arrange; switched off in Layers (reno.3dCool). Units are sized as a suggested Samsung WindFree System 3 + System 2, with two compressors on the ledge. _Reach (5.5 m for 9k, 6.5 m for 12k, 8 m for 18k BTU) and the way it sinks are estimates, not Samsung figures._
  Files: `src/fitout3d.ts`, `src/views/Room3D.tsx`, `src/walk3d.ts` · Added 2026-12-24
- **3D view: CAD file download** (`live`, user) — Downloads the plan as a DXF (AutoCAD R12, millimetres, 1:1) with one layer for each item; hidden items come in with their layer off. For handing to an ID.
  Files: `src/dxf.ts`, `src/views/Room3D.tsx` · Added 2026-12-24
- **3D view: change the vinyl floor** (`live`, user) — 🪵 Vinyl floor switches the planks in the living and dining area, corridor and bedrooms between HDB's Royal Oak and white vinyl. The choice is saved for both of you and shows on the shared mood board's 3D view. _White vinyl is a sample colour, not a supplier's product._
  Files: `src/floors.ts`, `src/views/FloorBar.tsx`, `src/views/Room3D.tsx` · Added 2027-01-02
- **3D view: choose the coffee machine and water dispenser** (`live`, user) — ☕ Coffee machine and 💧 Water dispenser in the tools turn to the dry pantry and swap between real models at their listed sizes, drawn from their shops' photos: Nespresso CitiZ Platinum or Essenza Mini, and Wellno Flo, Wells Slim One or Happie Joy. Drag one along the counter, or use the arrows and Turn; it says how far it is from each end and warns when it bumps into something. The choice and spot are saved for both of you and show on the shared mood board's 3D view. _Overall sizes are the shops'; spouts, trays and depths are scaled off photos, so allow a centimetre or two. Pipes, plugs and the raised base aren't drawn. Prices are from 2 Jan 2027. Jars and mugs in the way are put away._
  Files: `src/counter3d.ts`, `src/coffee3d.ts`, `src/dispenser3d.ts`, `src/views/CounterBar.tsx`, `src/views/Room3D.tsx`, `src/furniture3d.ts`, `src/fitout3d.ts`, `src/accessories.ts` · Added 2027-01-02
- **3D view: corner map while walking** (`live`, user) — A small floor plan in the corner of the walk-through: the room you're in shaded, a dot where you stand and a cone showing where you're looking, matching the zoom. Tap a room to jump there. 🗺 Map in Tools hides it (remembered on the device, reno.3dMap).
  Files: `src/views/MiniMap.tsx`, `src/views/Room3D.tsx`, `src/styles.css` · Added 2026-12-28
- **3D view: cream style (奶油风) or Japandi** (`live`, user) — 🎨 Look in the 3D view's tools changes the whole flat between cream style (milky walls and cabinets, pale oak, soft fabrics, champagne metal) and Japandi (white walls, warm oak, black metal). Cream style is the one shown until you pick. The choice is saved for both of you and shows on the shared mood board's 3D view. _Colours only, not shapes. Real products, appliances, Buy list and library furniture, the chosen kitchen top and what HDB fits (floors, window frames, main door, folding bathroom doors) keep their own colours._
  Files: `src/theme3d.ts`, `src/views/ThemeBar.tsx`, `src/views/Room3D.tsx`, `src/furniture3d.ts`, `src/sharedFlat.ts` · Added 2027-01-01
- **3D view: Doors (swings and collisions)** (`live`, user) — 🚪 Doors in the 3D view's tools marks the floor each door, drawer and pull-out needs to open, in 3D, on the 2D plan and while walking, and opens or shuts them all at once. Ones that hit a wall, furniture or another door turn red, ones that only meet while both are moving turn amber. The list says what hits what and how far it opens; tapping one opens just those doors and turns the view to them. Doors go back to how they were when it's put away. The main door now opens too (a wide and a narrow leaf, as in HDB's virtual tour).
  Files: `src/doors3d.ts`, `src/views/Room3D.tsx`, `src/fitout3d.ts` · Added 2027-01-01
- **3D view: everyday accessories** (`live`, user) — Everyday things on and around the furniture: electric toothbrushes, toothpaste, soaps, towels, a wok, pots, knives, a kettle, dishes, cushions, desk and dressing-table things. They move with the furniture they stand on. 🧴 Accessories hides or shows them all. _Shapes and places are typical, not things you own. A library piece put in a dining or coffee table's place keeps what fits on it; other replaced pieces lose theirs._
  Files: `src/accessories.ts`, `src/views/Room3D.tsx` · Added 2026-12-28
- **3D view: fit-out from the marked-up plan** (`live`, user) — Around 130 pieces from the marked-up floor plan and the ID meeting, each at real size. Carpentry runs from the entrance round to the living room: over the shelter door (one hollow leaf that opens together with the steel door), round the corner with a shoe bench facing the living room, and along the shelter wall. The TV sits flush in a 100 mm false wall that runs the whole length of its side, window to corner. The living and dining ceiling is a cove: a lowered border with downlights and a hidden warm light strip, its board shown only from inside (Walk through, Stand in it). Also dining for 8, island with stools, kitchen run with a corner fan and exhaust trunking from the hood to the yard window, robot vacuum dock (Dreame X60 Master, no water tank) under the yard sink, a U of carpentry wardrobes and a vanity with a flip-up mirror beside the master bed under a false ceiling, both bathrooms with window exhaust fans, an electric tankless toilet with a waterproof power point and a shower with a lower floor behind a half wall (niche inside, glass on top), a floating sitting ledge in the master shower, bedroom 2 as a mahjong and gym room, bedroom 3 as a study with two adjustable desks on the right wall, aircon, lights and doors. No ceiling fans. Shelter door storage faces inside. Pieces the plan places go to its spots; anything moved since is kept. _Positions are scaled off the drawing (≈); each piece says whether it's from the plan, the notes or a guess. The electric toilet is a stand-in, not a shop's model._
  Files: `src/fitout3d.ts`, `src/furniture3d.ts`, `src/model3d.ts`, `src/toilet3d.ts` · Added 2026-12-24
- **3D view: floor fans and their wind** (`live`, user) — A Shark TurboBlade TF200SM in the living room and master bedroom, sweeping 90°, with its wind drawn as a blue gradient (strong near, faint far), a line every metre and moving streaks, stopped by walls and tall furniture. Moves with the fan in Arrange; switched off in Layers (reno.3dWind). _Strength is an estimate that fades to nothing at 8.5 m, not a measured airflow._
  Files: `src/fitout3d.ts`, `src/views/Room3D.tsx`, `src/walk3d.ts` · Added 2026-12-24
- **3D view: Furniture library** (`live`, user) — 🛋 Furniture library: 110 real makers' 3D models, five of each of 22 types, together with our own Buy list, with search, room filters, and pictures or a table of sizes. Add one to the best free spot, or tap a piece in the flat and choose ⇄ Replace to see others of its type; a whole set of chairs changes at once, and Undo or the original brings the old one back. Tapping a piece shows its details, its shop page and a search for similar ones in Singapore. Our own items can have their .glb model attached. _Models from Amazon Berkeley Objects (CC BY 4.0), mostly sold in the US and UK. Replacements are saved in the home's layout, not on the Buy list. Uploaded models aren't on the share link._
  Files: `src/library.ts`, `src/data/furniture.json`, `src/cad3d.ts`, `src/views/Library.tsx`, `src/views/Room3D.tsx`, `src/views/AddFurniture.tsx`, `src/furniture3d.ts`, `public/furniture/CREDITS.md`, `server/api.mts` · Added 2026-12-28
- **3D view: gas water heater in four colours** (`live`, user) — City Energy's Life L10WFE gas water heater hangs in the service yard at its listed size (300 × 165 × 450 mm), drawn from its product photos. 🚿 Water heater in the tools turns to its front and tries it in sky blue, white, pink or green; the choice is saved for both of you and shows on the shared mood board's 3D view. Tap it for its details, shop page and 3D CAD file. _The spot is a suggestion: City Energy must confirm it, the exhaust and the pipes, which aren't drawn. The shop gives no side view, so how the depth is shared out is an estimate._
  Files: `src/heater3d.ts`, `src/views/HeaterBar.tsx`, `src/views/Room3D.tsx`, `src/fitout3d.ts` · Added 2026-12-31
- **3D view: hands-on guide to moving** (`live`, user) — Teaches the 3D view one gesture at a time: turn, zoom, slide, hold on a piece for its details, open and shut a door, walk through, walk around. Each step waits until you do it for real, says well done, then shows the next; a ring marks something to try it on. Wording follows touch or mouse. Back, Skip and ✕ (or Esc) any time. Starts by itself the first time the 3D view is opened on a device (reno.3dGuide), on the mood board's share link too, and again from Tools » 👆 How to move.
  Files: `src/views/Guide3D.tsx`, `src/views/Room3D.tsx`, `src/styles.css` · Added 2026-12-24
- **3D view: hold on a piece for its details** (`live`, user) — Hold on any piece (about half a second) to see a card with its brand, model, price, status, specs and shop link from the Buy list item it stands for (or a note that it has none yet), its size and where it came from, with a Hide button and Undo. A tap only opens or closes doors, drawers and curtains, and closes an open card.
  Files: `src/views/Room3D.tsx`, `src/furniture3d.ts`, `src/views/Products.tsx`, `src/styles.css` · Added 2026-12-24
- **3D view: how to do the maintenance** (`live`, user) — 🧽 Maintenance in the 3D view, or ▶ Show me how on a task in Home → Maintenance, has one of you walk to each spot and act out the job step by step with the right tool: through their eyes or from outside. Pick one task or a whole round (due, daily, weekly…), go back or on a step, and mark it done. _Steps are general guidance; the appliance's manual comes first. Your own tasks use their notes as the steps, at the places ticked on the plan. Some places (gas hose, DB box, smoke alarm) are guesses._
  Files: `src/howto.ts`, `src/tools3d.ts`, `src/person3d.ts`, `src/routine3d.ts`, `src/views/ChorePanel.tsx`, `src/views/Room3D.tsx`, `src/views/Maintenance.tsx` · Added 2026-12-28
- **3D view: Layers (show and hide)** (`live`, user) — 👁 Layers lists everything in the room or flat by kind; tick to show or hide a single item or a whole kind, tap a name to light it up with its size. A switch puts back the kitchen–service yard wall. Remembered on the device (reno.3dOff, reno.3dYardWall).
  Files: `src/views/Room3D.tsx`, `src/styles.css` · Added 2026-12-24
- **3D view: look out of the windows** (`live`, user) — From inside the 3D flat, the windows look out on the estate from our own storey: Parc Meadow's blocks, carparks, linkways, porches, roads and trees, and the blocks beyond. 🪟 Window view lists the bedroom and living room windows with the block each one faces and how far it is, and stands you at the one you pick. The estate can be switched off and its block names on (reno.3dEstate, reno.3dShowBlocks). The storey comes from the unit number in the home's address. On the mood board's share link too, unless the map and address are hidden there. _Block outlines traced from OneMap; storeys, linkways and gardens from the site plan in HDB's sales brochure. Heights, colours and most trees are approximate, blocks outside the precinct are all drawn 14 storeys high, and the future high-rise site to the west is shown empty._
  Files: `src/estate3d.ts`, `src/data/estate.json`, `src/views/Room3D.tsx`, `src/styles.css`, `src/sharedFlat.ts` · Added 2026-12-28
- **3D view: mirrors that reflect** (`live`, user) — Standing in the flat, the nearest mirror in view shows the room and whoever you're walking or watching as: the bathroom, dressing and gym mirrors, and mirrors from the furniture library. _One mirror at a time, within 6 m: each reflection costs as much to draw as the view._
  Files: `src/mirror3d.ts`, `src/views/Room3D.tsx` · Added 2026-12-28
- **3D view: Morning routine** (`live`, user) — 🚶 Routine plays the morning with two animated figures drawn like us (a black shirt and khakis, a coral dress and long hair; which is whose can be changed): they sleep, get up, use the bathrooms, dress, cook, eat and leave, walking round the furniture and using the doors, lids and curtains. Play, pause, 2× speed, a time slider, follow one of them, dots on the walk-through map, and a warning when both need the same thing at once. Names, times and steps can be changed and are saved for both of us. 👁 Watch as either of us, from the panel or while it plays: the view goes along by itself, seeing what they see (drag to look about). Without the routine, the walk-through can be from either one's eye level. _Starts from an example morning. Not on the mood board's share link._
  Files: `src/routine3d.ts`, `src/person3d.ts`, `src/views/RoutinePanel.tsx`, `src/views/PlayBar.tsx`, `src/views/Room3D.tsx`, `src/walk3d.ts` · Added 2026-12-28
- **3D view: New Year film on the TV** (`live`, user) — The TV plays an animated Happy New Year 2027 scene (fireworks over a city bay, mirrored in the water, with a countdown), drawn by the app; switch it off in 👁 Layers. _No sound._
  Files: `src/newyear3d.ts`, `src/views/Room3D.tsx` · Added 2026-12-28
- **3D view: open cabinets, drawers and curtains** (`live`, user) — Tap a cabinet door, drawer, pull-out, oven, dishwasher or microwave to open or close it and see inside; tap a curtain (windows and wardrobe) to draw it. Both bathrooms have HDB's two-panel folding door from the virtual tour, which folds and unfolds when tapped. Tap a toilet to lift its lid.
  Files: `src/fitout3d.ts`, `src/furniture3d.ts`, `src/views/Room3D.tsx`, `src/toilet3d.ts` · Added 2026-12-24
- **3D view: ROM day** (`live`, user) — 💍 ROM day shows our solemnisation at home as a layer of its own: backdrop, moon gate, signing table, aisle, guest chairs, flowers, candles, welcome table and cake. Our current layout can be hidden, cut to the built-ins or left on show. Pick 11, 16 or 21 seats and one of three flower colours, switch each kind of decoration, and see it from the door, down the aisle or from the front. Pieces move in Arrange (saved for both, under rom: keys); the CAD file has every ROM piece on its own layer, with what's hidden switched off. _Sizes are typical ones, not a vendor's. Switches are kept on the device (reno.3dRom). Left out of the mood board's share link, and off while the routine plays._
  Files: `src/rom3d.ts`, `src/views/RomPanel.tsx`, `src/views/Room3D.tsx`, `src/mesh3d.ts`, `src/dxf.ts`, `src/sharedFlat.ts` · Added 2027-01-02
- **3D view: Sunlight** (`live`, user) — ☀️ Sunlight shows where the sun comes from on any day and time in Singapore, with beams and light patches through the windows it shines into (drawn curtains stop them), the sun's path and compass, a Play the day button (the panel shrinks to a slim bar while it plays), each window's hours of direct sun, and hours a day by month. Uses the north set on the floor plan. _Counts our own walls and window fins, not nearby blocks or clouds._
  Files: `src/sun3d.ts`, `src/views/Room3D.tsx`, `src/walk3d.ts`, `src/styles.css`, `src/views/PlayBar.tsx` · Added 2026-12-24
- **3D view: try sintered stone on the kitchen top** (`live`, user) — 🪨 Kitchen top shows 30 sintered stone colours sold in Singapore (Dekton at Cosentino, Mysa at Aurastone, Lapitec at Hafary), each with its supplier's page. Tapping one puts the real slab picture, at its real size, on the counters, island, pantry and yard tops, and on the kitchen wall behind the counter. Dekton Keena shows until one is picked; plain white is there too. The choice is saved for both of you and shows on the shared mood board's 3D view. _Slab pictures load from the suppliers' sites and are not copied here. Lapitec colours are plain and measured from small pictures; Mysa slabs' scale is assumed. Screens can't show exact colours: check a real sample._
  Files: `src/stones.ts`, `src/views/StoneBar.tsx`, `src/views/Room3D.tsx` · Added 2026-12-28
- **3D view: walk home from the lift** (`live`, user) — 🛗 From the lift starts the walk-through in the lift lobby on our storey: along the common corridor past the neighbours' doors, then in through the gate and main door, which open as you walk up and shut behind you. You can walk out the same way. The corner map shows the way from the lifts while you're outside. Door numbers and the storey come from the unit number in the home's address, and are left off when it isn't known. _Lifts, corridor, recesses and doors are measured from the 3rd to 13th storey floor plan in HDB's sales brochure (about 5 cm). Finishes, railing height, signs and lights are a guess. The lifts and stairs don't open._
  Files: `src/corridor.ts`, `src/corridor3d.ts`, `src/walk3d.ts`, `src/estate3d.ts`, `src/data/estate.json`, `src/views/MiniMap.tsx`, `src/views/Room3D.tsx`, `src/styles.css` · Added 2027-01-01
- **App shell with tab navigation** (`live`, user) — Six tabs (Home, Rooms, To-do, IDs, Spend, Inbox) in a left sidebar on desktop that becomes a fixed bottom tab bar under 760 px. Furniture & appliances live in the Rooms tab.
  Files: `src/App.tsx`, `src/styles.css` · Added 2026-11-16
- **Brief tab: needs and wants** (`live`, user) — Its own tab in the menu. Lists what we need, want, haven't decided and don't want, by room or topic, for every interior designer to quote on. Add, reword, retype and remove lines, or show one type at a time. Area chips (Kitchen, Living / Dining, Master bathroom…) show one area on its own, and each area also lists its Buy list appliances and furniture. Copy to send puts it, or just the chosen area, on the clipboard as plain text; lines marked 🔒 (e.g. the budget) stay out unless ticked. Saved in the home details and shown on the mood board; its share link leaves it out unless switched on, and always leaves out 🔒 lines. Claude reads it in get_overview and can replace it with update_home. A summary at the top holds the key facts (budget, theme, kids, stay duration), as 2x2 tiles with a short value and a note that opens for the details; each is editable, lockable and removable, and more can be added. Each room is its own card with a coloured header, icon and count that stays in view while scrolling, and its area chip has the same colour.
  Files: `src/views/Brief.tsx`, `src/brief.ts`, `src/App.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts`, `server/mcp.mts`, `src/views/Products.tsx` · Added 2027-01-02
- **Deep links to tabs** (`live`, user) — The open tab is kept in the URL hash (#rooms, #todos…) via history.replaceState, so reloads and bookmarks land on the same tab. #buy (the old Buy list tab) opens Rooms → Furniture.
  Files: `src/App.tsx` · Added 2026-11-16
- **Each ID's own timeline (Gantt)** (`live`, user) — Every ID card has a Timeline button that opens that ID's proposed schedule for our reno as its own Gantt chart, kept apart from our to-do timeline: phases (design & quote, contract, keys & defects, permits, works, handover), drag to move or resize steps, zoom, shift all steps, add/edit/delete steps, or start from typical steps built from today and our key collection date. Cards and the table show each plan's date span. IDs also get a 'Meeting photos & sketches' field (e.g. the floor plan they marked up).
  Files: `src/views/IdTimeline.tsx`, `src/views/Gantt.tsx`, `src/views/Designers.tsx`, `src/types.ts`, `src/styles.css` · Added 2026-12-12
- **Entrance screen wall and seat** (`live`, user) — From our marked-up plan, in the 3D view: a 940 mm wall carried on from the living room carpentry so the front door doesn't look straight at the window, with a reeded glass window in it, a seat behind it facing the door (the morning routine puts shoes on here), and the shoe cupboard beside it. The shoe cabinet opposite ends in a curve at the living room.
  Files: `src/fitout3d.ts`, `src/routine3d.ts`
- **Furniture tab (in Rooms)** (`live`, user) — Rooms → Furniture (beside Plan & ideas and Mood board), formerly the Buy list tab: furniture and appliances being bought, with summary tiles (decided, bought, still considering, necessities to decide), status chips with counts, a filter panel, cards or a sortable table. Old #buy links open it.
  Files: `src/views/Products.tsx`, `src/views/Rooms.tsx`, `src/App.tsx` · Added 2026-12-11
- **Gas heater pipes in the 3D view** (`live`, user) — The gas water heater's pipes, numbered in the order the water runs: gas (yellow) and cold water (blue) into the heater, then one insulated hot water main (red) under the yard's louvred window, up its end wall and through the bathroom walls at ceiling height, to the common shower and the master shower only; basins and sinks stay on cold water. Tap one for what it is; 👁 Layers » Pipes hides them, and they're in the CAD file. A proposal: the gas and cold water points are guesses.
  Files: `src/pipes3d.ts`, `src/fitout3d.ts`
- **Home tab** (`live`, user) — Home details hero (name, type, address with Google Maps link, area), a map of where the home is, summary tiles linking to other tabs, key facts, style, links, notes, contacts, maintenance, plans & documents, and Settings.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **ID confidence, offers and meeting notes** (`live`, user) — Each ID gets a 'how sure are we' rating out of 10 (shown as a badge, a Front-runner tile and a column in the cards, table and quote comparison), an offer/promo with a commit-by date and days left, and meeting notes in the contact log that keep their headings and bullet points, folding long notes behind 'Show all'.
  Files: `src/views/Designers.tsx`, `src/types.ts`, `server/lib/tools.mts`, `src/styles.css` · Added 2026-12-12
- **Inbox tab** (`live`, user) — Saved social posts and photos, newest first, with paste-a-link box, archive toggle and per-post actions.
  Files: `src/views/Inbox.tsx` · Added 2026-11-16
- **Interior designers (IDs) tab** (`live`, user) — Log of every interior designer contacted: summary tiles (incl. front-runner), status filter, cards or table view and a quote comparison table.
  Files: `src/views/Designers.tsx` · Added 2026-12-04
- **Mood board share link for IDs** (`live`, user) — A read-only page at /board/<link> that interior designers open with no sign-in: everything the live mood board shows (ideas and photos, floor plan, map, the flat in 3D with its virtual tour and 360° designs, layout versions), view-only, refreshed every minute and when the tab comes back. Made, copied, renewed or stopped from the Mood board view, with options to hide prices, show dropped ideas, and hide the map, address and window view (shown by default); an idea can be kept off it from its edit form. A name of your choice can go in the link (/board/our-reno-<random part>); changing it doesn't break links already sent. Show our brief and appliances (off by default) adds the brief and Buy list items, without 🔒 lines.
  Files: `src/views/MoodBoard.tsx`, `src/board.ts`, `src/App.tsx`, `server/lib/board.mts`, `server/api.mts`, `src/sharedFlat.ts`, `src/store.ts`, `src/views/Room3D.tsx`, `src/views/LayoutHistory.tsx`, `src/brief.ts` · Added 2026-12-15
- **Pebble landscaping at the entrance** (`live`, user) — Inside the main door in the 3D view: pale pebbles, four staggered slate stepping stones to the living room and a warm light strip along the edges, filling the entrance area on our marked-up plan with its rounded corner and running up to the shoe cabinet's curved end. Kept to 14 mm high so the main and shelter doors can pass over. A Totoro garden figure stands on the pebbles by the entrance seat. 👁 Layers » Landscaping hides it.
  Files: `src/landscape3d.ts`, `src/totoro3d.ts`, `src/mesh3d.ts`, `src/fitout3d.ts`
- **Render this view (3D)** (`live`, user) — Stop anywhere in the 3D view (walking, standing in a room, from outside, or a paused routine) and ✨ Render this view (or P) turns exactly that view into a photorealistic picture. Optional direction and ideas; carry on walking while it renders, then flip between the render and the 3D view. Kept under the room's Renders. Not on the share link, or while 🚪 Doors, 🌗 Compare looks or the guide is open.
  Files: `src/views/ViewRender.tsx`, `src/views/Room3D.tsx`, `src/views/Rooms.tsx`, `server/lib/render.mts` · Services: Google Gemini · Env: `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL` · Added 2027-01-01
- **Rooms & ideas tab** (`live`, user) — The flat's floor plan at the centre: tap a room to open its ideas, worries, HDB virtual tour and renders. Rooms not on the plan are chips below it. Add, rename and delete rooms (deletion blocked while it has ideas or worries). A switch at the top flips between this and the mood board.
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Settings section** (`live`, user) — Settings on the Home tab: account, render status, sign out, backup, and the Feature Log. Reachable from the user's name in the sidebar.
  Files: `src/views/Home.tsx`, `src/App.tsx` · Added 2026-11-16
- **Sign-in screen** (`live`, user) — Shown when /api/state returns 401: Google button, setup hint when sign-in isn't configured, local dev sign-in button, and sign-in errors passed back in ?signin_error.
  Files: `src/App.tsx` · Added 2026-11-16
- **Spending tab** (`live`, user) — Budget, committed and paid tiles, category breakdown bars (click to filter) and the list of spending records.
  Files: `src/views/Spend.tsx` · Added 2026-11-16
- **To-do tab** (`live`, user) — Checklist grouped into sections (the section with the soonest open to-do first) with a progress bar, hide-done toggle, inline add per section and new sections, and a List / Timeline switch (remembered on the device).
  Files: `src/views/Todos.tsx` · Added 2026-11-16
- **Unsorted inbox badge** (`live`, user) — The Inbox tab shows how many saved posts haven't been turned into an idea or archived.
  Files: `src/App.tsx`, `src/store.ts` · Added 2026-11-16

## Frontend — UI & Interactions
- **360° design versions** (`live`, user) — When a room has several finished 360° renders, pick which version to show or compare.
  Files: `src/views/Tour.tsx` · Added 2026-12-10
- **360° look-around controls** (`live`, user) — Drag to look around, pinch or mouse wheel to zoom (35–105° field of view), arrow keys to turn, Escape to close.
  Files: `src/views/Tour.tsx` · Added 2026-12-10
- **3D furniture models from measurements** (`live`, user) — Builds 21 kinds of furniture (sofas, L-shaped sofas, beds, tables, desks, cabinets, wardrobes, shelves, rugs, lamps…) or a plain box at the exact width, depth and height, in chosen colours, with doors and drawers that open. Preview to turn round, and a 3D CAD file (.dxf, millimetres, 1:1). _The overall size is exact; legs, cushions and doors are typical of the kind, not copied from the product._
  Files: `src/shapes3d.ts`, `src/mesh3d.ts`, `src/views/ModelPreview.tsx`, `src/furniture3d.ts` · Added 2026-12-27
- **3D view: compare two looks** (`live`, user) — 🌗 Compare looks in the 3D view draws the flat in two looks at once, such as Japandi and cream style, either side of a line you drag (or move with the arrow keys). Both sides turn, zoom and walk together. Pick the look for each side; Use this look saves one as ours. Comparing alone saves nothing, so it also works on the shared mood board's 3D view. _One scene drawn twice a frame, clipped at the line; only colours change between the two. New looks added to src/theme3d.ts show up in the pickers._
  Files: `src/compare3d.ts`, `src/views/CompareLooks.tsx`, `src/views/Room3D.tsx`, `src/views/ThemeBar.tsx`, `src/theme3d.ts`, `src/furniture3d.ts`, `src/snap3d.ts` · Added 2027-01-01
- **Add buy-list item to Spending** (`live`, user) — Turns an item into a Spend record and keeps its amount in step with the price on later saves.
  Files: `src/views/Products.tsx` · Added 2026-12-11
- **Archive ideas** (`live`, user) — Each idea card has Archive beside Remove: an archived idea is hidden from the room's ideas, the plan's idea counts and tooltips, the room chips, the mood board and the render's default picks, but kept. Show N archived lists a room's archived ideas, each with Unarchive. The connector's save_idea takes archived, and get_overview counts archived ideas per room.
  Files: `src/views/Rooms.tsx`, `src/board.ts`, `src/types.ts`, `server/lib/tools.mts` · Added 2026-12-18
- **Budget and category breakdown** (`live`, user) — Set a total budget; tiles for committed, paid, still owed and left/over budget; per-category paid vs owed bars that filter the list.
  Files: `src/views/Spend.tsx` · Added 2026-11-16
- **Budget buckets and starter list** (`live`, user) — Spending grouped into renovation, fittings, appliances and furniture with suggested splits (60/8/20/12%) of the total budget, per-bucket budgets you can set, over-budget warnings, and a one-click starter list of common items to price.
  Files: `src/views/Spend.tsx`, `src/styles.css`, `src/types.ts` · Added 2026-12-21
- **Buy list filters** (`live`, user) — Filter panel for cards and table: text search (name, brand, model, supplier, specs, size, colour, warranty, notes, dislikes), necessity, type, room, total cost range (a price range matches if it overlaps), price set/estimate/none, brand, supplier, added to Spending, delivery date set. Shows how many match, with Clear filters.
  Files: `src/views/Products.tsx`, `src/styles.css` · Added 2026-12-12
- **Buy list items** (`live`, user) — Photos, type, one or more rooms with a quantity for each (e.g. 1 in the living room, 1 in the bedroom), brand, model, specs (one per line), size, colour, supplier and link, price range seen, actual price and quantity, delivery date, warranty, dislikes and notes; status considering → decided → ordered → delivered / dropped; need or nice-to-have.
  Files: `src/views/Products.tsx`, `src/types.ts` · Added 2026-12-11
- **Buy list table view with sorting** (`live`, user) — Cards or table toggle. The table has sortable columns (item, brand/model, supplier, room, price, need, status, delivery date; click again to reverse), a delivery column, and a footer with the item count and total of what is shown. _Sorting added 2026-12-12._
  Files: `src/views/Products.tsx` · Added 2026-12-11
- **Buy list totals** (`live`, user) — Tiles for decided total (and unpriced count), bought total, considering estimate range and necessities still undecided.
  Files: `src/views/Products.tsx` · Added 2026-12-11
- **Buy list types, pros & cons** (`live`, user) — Each buy-list card opens a pop-up of the item's types side by side, pros and cons grouped by category (cost, space, performance, upkeep, install, look). Tap the ones that matter: the rest are struck out, each type shows how many matter and the best match is flagged. Gemini generates or refreshes the types (POST /api/products/:id/types); the connector's save_product can set them too.
  Files: `src/views/Products.tsx`, `server/api.mts`, `server/lib/tools.mts`, `src/types.ts`, `src/styles.css` · Added 2026-12-14
- **Compare design with handed-over room** (`live`, user) — Lays the 360° design over the original, turning together: Fade (opacity slider) or Split (draggable, keyboard-movable divider).
  Files: `src/views/Tour.tsx` · Added 2026-12-10
- **Compare designer quotes** (`live`, user) — Side-by-side table of quoted designers, cheapest first: quote, timeline, payment terms, warranty and rating.
  Files: `src/views/Designers.tsx` · Added 2026-12-04
- **Contacts** (`live`, user) — Contractors and suppliers with role, tap-to-call phone, email, link and notes.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **Delete confirmation** (`live`, user) — Every delete asks for confirmation ("This can't be undone").
  Files: `src/ui.tsx` · Added 2026-11-16
- **Designer contact log** (`live`, user) — Dated log of each message, call, meeting, site visit or quote per designer, newest first.
  Files: `src/views/Designers.tsx` · Added 2026-12-04
- **Designer scorecard** (`live`, user) — Seven criteria (listening, clarity, ideas, quote, references, management, rapport) scored 1–5 with an average badge and notes.
  Files: `src/views/Designers.tsx`, `src/types.ts` · Added 2026-12-08
- **Designers table view** (`live`, user) — Cards or table toggle for the IDs list with aligned field rows. In the table, tap a cell to edit it in place (text, dates, choices, quote, stars): Enter or tapping away saves, Esc cancels. Score, checklist, Wispr and last contact open the ID's form.
  Files: `src/views/Designers.tsx` · Added 2026-12-08
- **Drag ideas onto the checklist** (`live`, user) — Link an idea to a type in a room's checklist (e.g. Bed → Storage bed) or to an item as a whole. Dragging an idea card opens a drop panel at the side with the room's checklist, so there's no scrolling up to it: rest on an item to open its types, drop on a type or on the item. The page also scrolls when dragging near its top or bottom edge, and the checklist itself accepts drops too (hovering a closed item opens it). Each idea card's ☑ Link button links without dragging (also on phones), as does the Checklist field in the idea's edit form. Linked ideas show as small chips (photo and title) under the type: tap to open the idea, × to unlink. Each item shows how many ideas are linked, and each idea card lists its links.
  Files: `src/views/Checklist.tsx`, `src/views/Rooms.tsx`, `src/types.ts`, `src/styles.css` · Added 2026-12-18
- **Feature Log** (`live`, user) — This list: every feature of the app grouped by category, with search, status and layer filters, technical details and a changelog. Mirrored in FEATURES.md.
  Files: `src/views/FeatureLog.tsx`, `src/data/features.json`, `src/features.ts` · Added 2026-12-12
- **Feng shui, sun and wind on the floor plan** (`live`, user) — ☯ and ☀️ switches on the floor plan (Rooms tab and the 360° tour). ☯ lays the 8-sector bagua from the flat's centre: element colours, life-area icons, ✓/! badges on kitchen, toilets, master bedroom and main door. ☀️ shows the NE (Dec–Mar) and SW (Jun–Sep) monsoons and colours each window by morning, hot afternoon or little sun. A north arrow and 🧭 slider set north, saved on the home (the Claude connector's update_home can set it too). Tap any icon on the plan, legend chip or 🧭 for a card saying what it means. _Windows traced from HDB's plan drawing; north is set by hand. Tinted slices let taps through to the rooms._
  Files: `src/fengshui.ts`, `src/views/PlanOverlays.tsx`, `src/views/FloorPlan.tsx`, `src/plan.ts` · Added 2026-12-21
- **Floor plan room picker** (`live`, user) — Rooms tab opens on HDB's own floor plan drawing with each room as a see-through box on top (placed from the plan's dimension ticks). Badges show each room's idea count; hover lists the ideas; tap a room to open its ideas (adds the room if it's missing).
  Files: `public/plan`, `src/plan.ts`, `src/views/FloorPlan.tsx`, `src/views/Rooms.tsx` · Added 2026-12-13
- **Floor plan with dimensions** (`live`, user) — SVG floor plan in the tour with each room's width × depth and area; the current room is highlighted and tapping a room walks there. _Sizes marked ≈ are scaled off HDB's drawing rather than labelled._
  Files: `src/plan.ts`, `src/views/FloorPlan.tsx`, `src/views/Tour.tsx` · Added 2026-12-10
- **Furniture from online** (`live`, user) — 🛒 From online (Furniture lists and the 3D view): paste a shop's link and it reads the name, brand, colour, price, photo and size off the page, or paste the product details, or type the size. Saves the item on the Buy list and stands it in the 3D view, even while considering. 🧊 3D model on a card does the same for an item already listed. No AI is used. _Some shops block reading or show sizes only in a picture: paste or type those. The size always shows for checking._
  Files: `src/views/AddFurniture.tsx`, `src/readProduct.ts`, `src/views/Products.tsx`, `src/views/Room3D.tsx` · Added 2026-12-27
- **HDB show-flat views per room** (`live`, user) — Four flat views (front, right, back, left) of the room as handed over, from HDB's virtual tour, opening in the lightbox.
  Files: `src/views/Rooms.tsx`, `src/tour.ts`, `public/tour` · Services: HDB virtual tour (static copies) · Added 2026-12-09
- **Home details editor** (`live`, user) — Edit name, flat type, address, floor area, overall style (used in every render), key facts (label/value pairs), links and notes.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **Home summary tiles** (`live`, user) — Committed spend vs budget, open to-dos, ideas decided and unsorted inbox, each linking to its tab.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **ID checklist, next appointment and table columns** (`live`, user) — Each ID shows a checklist of what's on file (Wispr summary, Wispr transcript, layout), worked out from what's saved, on its card, in its form and as a table column. IDs get a 'Layout' photo field and a next appointment (date, optional time, what for). The table has a Columns picker, remembered on the device, to show any of ~23 fields (status, phone, met on, next appt, quote, payment, rating, score, how sure, offer, pros, cons, checklist, Wispr, last contact, follow-up…). The connector's save_designer takes nextAppt and floorPlanPost, find shows each ID's checklist, and get_overview lists upcoming appointments.
  Files: `src/views/Designers.tsx`, `src/types.ts`, `src/styles.css`, `src/views/Home.tsx`, `server/lib/tools.mts` · Added 2026-12-13
- **ID requirements checklist** (`live`, user) — What we need from an ID, ticked per ID in their form or the table's Requirements column: 2D space planning (AutoCAD), project management, detail drawings, 3D modelling, explains the reno flow, project schedule, explains materials, location & facilities, professional & affordable. Cards show how many are met. The connector's save_designer takes requirements.
  Files: `src/views/Designers.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts` · Added 2026-12-23
- **Import starter appliance list** (`live`, user) — One click adds the couple's starter appliance list (skipping names already present).
  Files: `src/views/Products.tsx` · Added 2026-12-11
- **Inbox notes, screenshots and archive** (`live`, user) — Note what you like, add screenshots of key moments, archive or delete posts; archived posts hidden by default.
  Files: `src/views/Inbox.tsx` · Added 2026-11-16
- **Interior designer records** (`live`, user) — Firm, designer, contacts, source, channel, status, meeting, site visit, quote with quotation photos, scope, timeline, payment terms, warranty, CaseTrust / HDB licence, experience, rating, pros/cons, next step and follow-up date.
  Files: `src/views/Designers.tsx`, `src/types.ts` · Added 2026-12-04
- **Layout beside each ID** (`live`, user) — Each ID's layout shows on its card, in the table and in Compare quotes: tap to open it full-size, or attach pictures or PDFs right there (button, Paste or Ctrl+V / ⌘V while pointing at it, or drag and drop). ✕ on the picture removes the one shown (asks first).
  Files: `src/views/Designers.tsx`, `src/ui.tsx`, `src/pdf.ts`, `src/styles.css` · Added 2026-12-23
- **Layout versions in the mood board** (`live`, user) — 📌 Update layout in mood board, in the 3D view, lists what changed since the last version and saves the layout as the next one, with an optional note. The mood board's Layout versions shows each version (who and when) on the plan with its changes drawn over it and numbered (added, moved with an arrow from where it was, turned, resized, hidden, removed), the same list in words, and a choice of version to compare with. Version 1 is saved by itself the first time either of you opens the 3D view or mood board. The share link shows the versions too, view-only.
  Files: `src/layouts.ts`, `src/views/LayoutHistory.tsx`, `src/views/MoodBoard.tsx`, `src/views/Room3D.tsx`, `server/lib/store.mts`, `src/types.ts` · Added 2026-12-24
- **Live demo (guided tour)** (`live`, user) — Settings → Live demo plays a 28-step guided tour of the whole app on your own data: it switches tabs, spotlights one feature at a time with a short card (title, one line, tags), opens things like a to-do's details or the Gantt card, and tidies up after. Plays at reading speed or step with Back / Next; Play/Pause, 1x/2x (remembered), Esc and arrow keys. Same player as the Portfolio demos; also starts with ?demo=1.
  Files: `src/views/LiveDemo.tsx`, `src/views/Home.tsx`, `src/App.tsx`, `src/styles.css` · Added 2026-12-12
- **Maintenance and prevention** (`live`, user) — On the Home tab: what to do to look after the flat and how often (daily to yearly), kept apart from prevention habits (e.g. flush only toilet paper). Closed to one line (with how many are due) until opened, then grouped by area, each group and task opening on tap. Starts with 132 tasks for the whole flat, from the hob and floor traps to the bed, laundry, aircon, windows, RCCB and household shelter; add, edit or remove any. Filter by how often, area and type, or tap a room. Mark done keeps the last date and works out the next one, flagging what's due.
  Files: `src/views/Maintenance.tsx`, `src/maintenance.ts`, `src/types.ts`, `src/views/Home.tsx`, `server/lib/store.mts` · Added 2026-12-25
- **Maintenance places on the floor plan** (`live`, user) — Highlights where each task happens in light colours (blue for maintenance, amber for prevention), as exactly as we know it: grout lines and room edges, worktop seals, floor traps, taps, under the sinks, exhaust fans, toilets. Bedding, sofa, appliances, wardrobe, aircon, doors and windows too. On the Home tab it follows the filters and the groups that are open (otherwise it shows only what's due), and 📍 shows one task alone; a tick box turns it off. The 🧽 switch shows the selected room's places on the Rooms and 360° tour plans, with a picker for one kind of place across the flat. Fixture positions come from our marked-up plan; not shown on the mood board's share link.
  Files: `src/views/UpkeepLayer.tsx`, `src/views/PlanOverlays.tsx`, `src/views/FloorPlan.tsx`, `src/maintenance.ts`, `src/styles.css` · Added 2026-12-25
- **Map with our home pinned** (`live`, user) — On the Home tab and the mood board: a street map with a pin on our block, labelled with block and unit, plus Google Maps and Directions links. Move pin sets the exact spot by tapping the map or dragging. The pin is kept with the home details (or set by Claude) and asked for again if the postal code changes. The mood board's share link shows it without the unit number, unless hidden.
  Files: `src/views/HomeMap.tsx`, `src/views/PinMap.tsx`, `src/place.ts`, `src/views/Home.tsx`, `src/views/MoodBoard.tsx`, `server/lib/tools.mts` · Added 2026-12-24
- **Modal dialogs** (`live`, user) — Shared modal with Escape to close, click-outside to close, body scroll lock, and a bottom sheet layout on narrow screens.
  Files: `src/ui.tsx`, `src/styles.css` · Added 2026-11-16
- **Mood board view** (`live`, user) — Rooms → Mood board: a dark band with the overall style and the colour palette (edited from the board, stored with the home details), then the floor plan with a tile per room around it (photo, name, idea count; rooms off the plan beside their neighbour or underneath). Tap a room on the plan or a tile to show just that room's ideas below, step through rooms with Previous / Next, filter by status, open photos full size, expand concerns and open questions, and edit an idea from its card. Open 3D view, on the Layout versions card, opens the whole flat in 3D; the share link shows the same sections, view-only. The board's plan is a clean outline with room names only (no sizes), and can switch to HDB's drawing. A map under the style band shows where the home is. Our brief is on it too: the key facts and topics at the top, and each room's needs, wants, undecided points and Buy list items (with status) above its ideas, always the current ones; lines marked 🔒 never show.
  Files: `src/board.ts`, `src/styles.css`, `src/views/MoodBoard.tsx`, `src/views/RoomExplorer.tsx`, `src/views/Rooms.tsx`, `src/brief.ts` · Added 2026-12-15
- **Nest and reorder checklist items** (`live`, user) — Drag a checklist item by its ⠿ handle onto the middle of another item to put it inside (e.g. Sofa material under Sofa), or onto the top or bottom edge of a row to move it above or below that item, which also takes a sub-item back out. Sub-items show indented under their item, always visible, and a closed item says how many are inside. On phones (no dragging) each open item has a Put under… picker. Removing an item moves its sub-items up a level. The connector's save_checklist_item takes under (an item's title, or "" for the top).
  Files: `src/views/Checklist.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts` · Added 2026-12-18
- **Paste or drop photos** (`live`, user) — Every photo picker (ideas, furniture, IDs' quotes, floor plans and meeting photos, inbox posts) takes pictures three more ways besides + Photo: Ctrl+V / ⌘V a copied picture or screenshot while a form is open (even with a text box focused, unless text is being pasted), a 📋 Paste button that reads the clipboard, and dragging picture files onto it. With several pickers, the one last pointed at gets the paste; outside a form, only a picker pointed at in the last 20 seconds takes it.
  Files: `src/ui.tsx`, `src/styles.css` · Added 2026-12-18
- **Photo lightbox** (`live`, user) — Full-screen photo viewer: click or arrow keys to step through, Escape to close, with an n / total counter.
  Files: `src/ui.tsx` · Added 2026-11-16
- **Photo thumbnails with add/remove** (`live`, user) — Reusable thumbnail strip that opens the lightbox and, when editable, uploads several photos at once and removes them.
  Files: `src/ui.tsx` · Added 2026-11-16
- **Plans & documents** (`live`, user) — Upload images or PDFs; sort them into folders you name (drag a document onto a folder or use its folder menu; tap a folder's name to rename it; deleting a folder keeps its documents); rename inline, remove, open PDFs in a new tab, and star one as the floor plan used for renders. _PDF support added 2026-12-10. Folders added 2026-12-25._
  Files: `src/views/Documents.tsx`, `src/pdf.ts` · Added 2026-11-16
- **Questions to ask the ID** (`live`, user) — ❓ Questions to ask on the IDs tab opens one standing list of questions, in sections, to refer to at every ID meeting. Add, reword and remove questions and add sections. It starts from a ready-made list (src/idquestions.ts) and saves in the home details on the first change. Claude reads it in get_overview and can replace it with update_home.
  Files: `src/views/IdQuestions.tsx`, `src/idquestions.ts`, `src/views/Designers.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts`, `server/mcp.mts` · Added 2026-12-31
- **Questions to help decide a checklist item** (`live`, user) — Any room checklist item can hold questions to talk through before deciding, grouped under headings, each with what to consider. Type our answer under a question (saved when you leave the box) and pick the type it points to; a tally shows which types the answers favour. ★ marks the questions that matter most. Add, rename and remove questions; a closed item shows how many are answered (❓ 2/11). Claude can add questions and answers through save_checklist_item. Hob, Countertop, Hood, Fridge, Sink and Cabinets start with 8–11 ready-made questions each (src/checklist.ts), which save with the item on the first change. Renaming an item keeps its questions, and common other names (e.g. Stove for Hob) get the same ones.
  Files: `src/views/Checklist.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts`, `src/checklist.ts` · Added 2026-12-31
- **Refine a render** (`live`, user) — Follow-up instruction on a finished render ("make the cabinets darker") edits that image instead of starting again.
  Files: `src/views/Rooms.tsx`, `server/lib/render.mts` · Added 2026-11-16
- **Render a room** (`live`, user) — Pick ideas, add direction and choose the shape (16:9, 4:3, 1:1, 3:4, 9:16) to start an AI render; shows how many idea photos and whether the floor plan will be used.
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Render cards** (`live`, user) — Each render shows its status (generating, progress of 6 for 360°, error), the brief (expandable), Copy brief to clipboard and delete.
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Renovation ideas** (`live`, user) — Ideas per room with details, motivation, worries, still-to-decide, photos, source link and status (considering / decided / dropped); filter by status. Remove an idea from its card (with a confirm) or from its edit form.
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Room checklist** (`live`, user) — Each room in Rooms → Plan & ideas has a checklist of decisions (Fan, Bed frame, Curtains…). Tick an item (we'll have it) to open its types (e.g. ceiling fan, standing fan, tower fan) and tick or strike out each; strike an item out (we won't) and all its types are struck out too. Pressing a mark again sets it back to undecided. Start from a suggested list for the kind of room (bedroom, living & dining, kitchen, bathroom, service yard, entrance, corridor, study, whole home: 10–17 types per item), add single suggestions, or type your own items and types (a known item like Fan gets its types filled in). Add and remove items and types, and rename them in place (tap a type's name, or an open item's name, to edit it; Enter or tapping away saves, Esc cancels), keep notes per item, clear choices, hide struck-out items; a bar shows how many are decided. A ticked type can be added to the room's furniture list in one tap.
  Files: `src/views/Checklist.tsx`, `src/checklist.ts`, `src/views/Rooms.tsx`, `src/styles.css` · Added 2026-12-18
- **Room checklist: multiple-choice answers that point to a type** (`live`, user) — The ready-made questions for Hob, Countertop, Hood, Fridge, Sink and Cabinets have answers to choose from. Each pick works out which types it points to or away from, and the item shows what all the answers point to, ranked, with starred questions counting double. You can still add a note or set where a question points yourself. _Fixed rules, no AI. Struck-out types are left out. Questions you add or reword are answered in your own words. The connector can read and set the choices._
  Files: `src/choices.ts`, `src/views/Checklist.tsx`, `server/lib/tools.mts` · Added 2026-12-31
- **Room sizes drawn on the floor** (`live`, user) — 📏 Sizes draws wall-to-wall length and breadth lines on the floor of bedrooms and living room, and a size label in smaller rooms. _Line positions are hand-calibrated per room; other rooms get a label only._
  Files: `src/floor.ts`, `src/pano.ts`, `src/views/Tour.tsx` · Added 2026-12-10
- **Room's furniture in Rooms** (`live`, user) — Rooms → Plan & ideas shows each room's confirmed furniture and appliances (decided, ordered, delivered) with their total, under the checklist; Show still considering adds the rest. + Item adds one to that room. Items with no room appear under a Whole home room.
  Files: `src/views/Products.tsx`, `src/views/Rooms.tsx` · Added 2026-12-18
- **Save a link to the inbox** (`live`, user) — Paste any link; it is saved with platform detection and, for TikTok/YouTube, caption and cover image.
  Files: `src/views/Inbox.tsx`, `server/lib/inbox.mts` · Added 2026-11-16
- **Spending records** (`live`, user) — Item, total cost, paid so far (with Mark fully paid), category, room, vendor, date, paid by and notes; status Not paid / Part paid / Paid.
  Files: `src/views/Spend.tsx` · Added 2026-11-16
- **Suggested spots for furniture** (`live`, user) — Finds up to eight spots in a room by rules, best first, with reasons and warnings: free floor, doors and a walkway kept clear, back to a wall, room in front, windows and cabinet doors left clear, sofa facing the TV, bedside table by the headboard. Offers to swap out the same kind of piece, and names other rooms when nothing fits.
  Files: `src/autoplace.ts`, `src/views/AddFurniture.tsx` · Added 2026-12-27
- **Tap-to-edit names** (`live`, user) — The room's name in Rooms, and checklist item and type names, are edited in place: tap the text to get a text box, Enter or tapping away saves, Esc cancels. Replaces the Rename buttons.
  Files: `src/ui.tsx`, `src/views/Rooms.tsx`, `src/views/Checklist.tsx`, `src/styles.css` · Added 2026-12-18
- **To-do Gantt chart** (`live`, user) — Interactive Gantt chart of dated to-dos (Timeline view): task names on the left, a coloured bar per to-do from start to due (a diamond for single-day ones) grouped into collapsible sections with summary bars, month and week headers, a line for today and a Today button, and Weeks / Months / Overview zoom (remembered on the device). Drag a bar to move it or its ends to change start or due (saved on release, with a live date tip); arrow keys nudge a focused bar by a day. Tap a bar for a details card with tick-off, ±1 week and Edit. Shift dates moves every open to-do from a date onwards by days or weeks, e.g. when key collection moves.
  Files: `src/views/Gantt.tsx`, `src/views/Todos.tsx`, `src/styles.css` · Added 2026-12-12
- **To-dos with details, dates and owners** (`live`, user) — Short titles with a + that opens the details (steps as a bulleted list), who and when; edit title, section, start and due dates, who and details; overdue dates are highlighted.
  Files: `src/views/Todos.tsx` · Added 2026-11-16
- **Tour mirrored to our unit** (`live`, internal) — Tour photos are mirrored to match the unit's floor plan; 360° renders made before the flip are mirrored when shown.
  Files: `src/tour.ts`, `src/pano.ts` · Added 2026-12-10
- **Turn an inbox post into an idea** (`live`, user) — Prefills the idea form from the AI suggestion (or caption and note) with the post's photos and link; the post then counts as converted.
  Files: `src/views/Inbox.tsx`, `src/views/Rooms.tsx` · Added 2026-11-16
- **Wispr Flow notes per ID** (`live`, user) — Each ID has a 'Wispr notes' section for meetings and calls recorded with Wispr Flow: date, title, the shared-note link, the summary (headings and bullets kept) and the full transcript (folded, with a word count). Notes can be edited or removed; cards show how many there are with a link to the latest. The connector's save_designer takes a wisprNote (saved in full, not shortened), and find returns transcript word counts unless asked for full transcripts.
  Files: `src/views/Designers.tsx`, `src/types.ts`, `src/styles.css`, `server/lib/tools.mts`, `server/mcp.mts` · Added 2026-12-13
- **Wispr summary and transcript PDFs per ID** (`live`, user) — Attach PDFs of a Wispr summary or transcript to an ID from the table's Wispr PDF column, their card or their form (button or drag and drop). The PDF is kept as it is, with its first page as the thumbnail; tap to open it, ✕ to remove. They tick the Wispr summary / transcript checklist going by the file name (a name with neither word ticks both), and are included in backups. The connector's find lists their names, not their contents.
  Files: `src/views/Designers.tsx`, `src/ui.tsx`, `src/pdf.ts`, `src/types.ts`, `src/views/Home.tsx`, `src/styles.css`, `server/lib/tools.mts` · Added 2026-12-23
- **Worries per part of a room** (`live`, user) — Worries grouped by part of the room (Bed, Floor…), each with the answer and fixes, open/sorted status, optional linked idea and source link; part names suggested from common parts and the room's own.
  Files: `src/views/Rooms.tsx` · Added 2026-12-10

## Frontend — State & Client Storage
- **Central client store** (`live`, internal) — Module-level store read with useSyncExternalStore; the whole state comes from GET /api/state.
  Files: `src/store.ts` · Added 2026-11-16
- **Download backup** (`live`, user) — Exports home, all collections and every referenced photo/PDF (base64) to one reno-backup-YYYY-MM-DD.json file, with progress.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **Import backup** (`live`, user) — Re-uploads photos with their original ids, then imports items in batches of 20 and reports how many were saved or skipped. Adds and updates only, never deletes. _Saved/skipped report added 2026-11-16 (#2)._
  Files: `src/views/Home.tsx`, `server/api.mts` · Added 2026-11-16
- **Live render progress** (`live`, user) — While any render is pending, the Rooms tab reloads state every 4 s.
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Optimistic saves** (`live`, internal) — Saves and deletes show immediately, then go to the API; on failure the app shows an error and reloads from the server. Refreshes are skipped while saves are in flight.
  Files: `src/store.ts` · Added 2026-11-16
- **Picks up the other person's changes** (`live`, user) — Reloads state every 30 s while the page is visible and whenever it becomes visible again.
  Files: `src/App.tsx` · Added 2026-11-16
- **Remembers last room** (`live`, user) — The selected room on the Rooms tab is kept in localStorage (reno.room).
  Files: `src/views/Rooms.tsx` · Added 2026-11-16
- **Remembers view choices** (`live`, user) — The Rooms view (Plan & ideas, Mood board or Furniture: reno.roomsView), cards/table choice on IDs (idView) and Furniture (buyView, and its filters in buyFilters), whether struck-out checklist items are hidden (reno.ckHide), and the tour's compare mode, plan and sizes toggles (reno.tour*) are kept in localStorage.
  Files: `src/views/Designers.tsx`, `src/views/Products.tsx`, `src/views/Tour.tsx` · Added 2026-12-08

## Authentication & Authorisation
- **Client ID metadata documents** (`live`, internal) — Accepts an https URL as client_id and reads the client's details from it; if it can't be fetched, accepts a return address on the same host.
  Files: `server/mcp.mts` · Added 2026-12-04
- **Email allow-list** (`live`, admin) — Only accounts in ALLOWED_EMAILS can sign in; it is re-checked on every request, so removing an email locks that person (and their Claude connection) out at once.
  Files: `server/lib/auth.mts` · Env: `ALLOWED_EMAILS` · Added 2026-11-16
- **Google sign-in** (`live`, user) — Google Identity Services button in redirect mode; the server verifies the ID token with Google (audience, issuer, verified email) and sets a session cookie. _Switched from pop-up to full-page redirect on 2026-11-16 because the pop-up ends on a blank page on iPhone._
  Files: `src/App.tsx`, `server/api.mts`, `server/lib/auth.mts` · Services: Google Identity Services · Env: `GOOGLE_CLIENT_ID` · Added 2026-11-16
- **Local dev sign-in** (`live`, developer) — With DEV set to true and DEV_LOGIN_EMAIL set in .dev.vars, a button signs in without Google. Never available on the deployed site.
  Files: `server/lib/auth.mts`, `server/api.mts`, `src/App.tsx` · Env: `DEV`, `DEV_LOGIN_EMAIL` · Added 2026-11-16
- **OAuth server for the Claude connector** (`live`, user) — OAuth 2.1 authorisation server: metadata at /.well-known/*, dynamic client registration, authorize with Google sign-in and a consent page, token endpoint with PKCE S256 and refresh tokens. Stateless: client ids and tokens are signed. _Access tokens last 1 day, refresh tokens 180 days, codes 5 minutes._
  Files: `server/mcp.mts`, `server/lib/auth.mts` · Env: `SESSION_SECRET` · Added 2026-12-04
- **One-time authorisation codes** (`live`, internal) — Each sign-in code is claimed once in D1 (meta table) so it can't be replayed.
  Files: `server/mcp.mts`, `server/lib/store.mts` · Added 2026-12-04
- **Return to consent page after sign-in** (`live`, internal) — A short-lived reno_next cookie sends the browser back to /oauth/authorize after Google sign-in when connecting Claude.
  Files: `server/lib/auth.mts`, `server/api.mts`, `server/mcp.mts` · Added 2026-12-04
- **Share shortcut token** (`live`, user) — POST /api/inbox also accepts Authorization: Bearer INGEST_TOKEN (constant-time compare) so the iPhone share Shortcut works without a session.
  Files: `server/lib/auth.mts`, `server/api.mts` · Env: `INGEST_TOKEN` · Added 2026-11-16
- **Sign out** (`live`, user) — Clears the session cookie and reloads.
  Files: `src/views/Home.tsx`, `server/api.mts` · Added 2026-11-16
- **Signed session cookie** (`live`, internal) — HMAC-SHA256-signed reno_session cookie (HttpOnly, Secure, SameSite=Lax) valid 30 days, compared in constant time.
  Files: `server/lib/auth.mts` · Env: `SESSION_SECRET` · Added 2026-11-16

## Backend — API & Server Logic
- **Collection CRUD** (`live`, internal) — PUT /api/c/:collection/:id merges fields into an item; DELETE removes it. PUT /api/home patches home details. Collection names and ids are validated.
  Files: `server/api.mts`, `server/lib/store.mts` · Added 2026-11-16
- **Deleted renders stay deleted** (`live`, internal) — If a render is deleted while the model works, its finished images are discarded rather than bringing it back.
  Files: `server/lib/render.mts` · Added 2026-12-10
- **GET /api/config** (`live`, internal) — Public sign-in config: Google client id, whether dev login is on and whether the server is configured.
  Files: `server/api.mts`, `server/lib/auth.mts` · Added 2026-11-16
- **GET /api/state** (`live`, internal) — Returns the user, home, every collection and AI status (ready, image model) in one call.
  Files: `server/api.mts`, `server/lib/store.mts` · Added 2026-11-16
- **Image and PDF storage endpoints** (`live`, internal) — POST /api/img uploads (JPEG/PNG/WebP/GIF up to 5.5 MB, PDF up to 30 MB, PDF magic bytes checked); GET serves with long immutable private caching; DELETE removes.
  Files: `server/api.mts`, `server/lib/inbox.mts`, `server/lib/store.mts` · Added 2026-11-16
- **JSON API router** (`live`, internal) — Single handler for /api/*: config, auth, state, home, collections, images, render, inbox, analyse and import; JSON errors with status codes and no-store caching.
  Files: `server/api.mts` · Added 2026-11-16
- **POST /api/import** (`live`, internal) — Upserts batches of items per collection and returns saved/skipped counts; unknown collections and bad ids are skipped.
  Files: `server/api.mts` · Added 2026-11-16
- **POST /api/inbox** (`live`, internal) — Saves a shared link (finds the URL inside shared text) or a raw image body as a photo post. _Photo bodies added 2026-12-10._
  Files: `server/api.mts`, `server/lib/inbox.mts` · Added 2026-11-16
- **POST /api/page and /api/page-image** (`live`, developer) — Fetches a shop's page (as plain text, up to 5 MB) for the browser to read, and saves a product photo from it. Signed in only; public http(s) hosts only, checked again at each redirect of a page.
  Files: `server/api.mts`, `server/lib/inbox.mts` · Added 2026-12-27
- **POST /api/render** (`live`, internal) — Creates a render record (flat, 360° or from a picture of a 3D view), builds its brief and starts the background workflow.
  Files: `server/api.mts`, `server/lib/render.mts` · Added 2026-11-16
- **Render background workflow** (`live`, internal) — Cloudflare Workflow RenderWorkflow runs renders outside the request. 360° renders are six steps (one per face, each retried once, 5-minute timeout) so finished faces survive restarts. _Replaced a Netlify background function on the 2026-12-04 move to Cloudflare._
  Files: `server/index.ts`, `server/lib/render.mts`, `wrangler.jsonc` · Services: Cloudflare Workflows · Added 2026-12-04

## Backend — MCP / Agent Tools
- **Claude connector (MCP server)** (`live`, user) — Remote MCP server at /mcp over streamable HTTP (stateless, JSON responses, batching), protocol versions 2024-11-05 to 2025-11-25, with server instructions for Claude (including a short, bulleted writing style for saved text). Bearer token required.
  Files: `server/mcp.mts` · Added 2026-12-04
- **Connector entries show who added them** (`live`, user) — Each person connects with their own Google account; items created through Claude record their name.
  Files: `server/mcp.mts`, `server/lib/tools.mts` · Added 2026-12-04
- **Tool: add_idea_photo** (`live`, user) — Attach photos to an idea. Inputs: idea, inboxPost (an inbox post's photos) or imageUrl (a public image link).
  Files: `server/lib/tools.mts` · Added 2026-12-10
- **Tool: add_to_inbox** (`live`, user) — Save a TikTok, Instagram, YouTube or web link to the inbox. Inputs: url, note.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: delete_item** (`live`, user) — Permanently delete an item from any collection, room checklist items included (rooms only once they have no ideas or worries; deleting a room also deletes its checklist). Inputs: collection, id.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: find** (`live`, user) — List or search a collection (ideas, worries, todos, expenses, designers, contacts, inbox, rooms, products, checklist). Inputs: collection, query, room, status, limit.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: get_overview** (`live`, user) — Home details, budget and spend totals, rooms with idea counts and checklist progress (items, ticked, struck out), open and overdue to-dos, designers with follow-ups due, buy list, unsorted inbox count and today's date (Singapore). No inputs.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: render_room** (`live`, user) — Start a 360° or single-image render of a room. Inputs: room, ideas, kind (360 | image), note.
  Files: `server/lib/tools.mts` · Added 2026-12-10
- **Tool: render_status** (`live`, user) — Latest renders of a room or the whole home with status and progress. Inputs: room?, limit.
  Files: `server/lib/tools.mts` · Added 2026-12-10
- **Tool: save_checklist_item** (`live`, user) — Add or update a room checklist item, found by id or by room and title: state (yes, no, open), notes, under (nest under another item by title; "" for the top), addOptions, tick, strikeOut, removeOptions (option names, matched case-insensitively; ticking a missing one adds it). questions adds or updates questions by their text (group, hint, key, answer, pointsTo an option); removeQuestions deletes them.
  Files: `server/lib/tools.mts`, `server/mcp.mts` · Added 2026-12-18
- **Tool: save_contact** (`live`, user) — Add or update a contact. Inputs: id?, name, role, phone, email, link, notes.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_designer** (`live`, user) — Log or update an interior designer, including scorecard scores, how sure we are we'd go with them (confidence 0–10), their current offer and its commit-by date, and a dated contact-log entry (log: date, kind, note; notes can use ### headings and - bullets). Also takes plan (the ID's proposed timeline as steps with phase, start and end; replaces the whole timeline) and inboxPost (attach photos shared to the inbox as meeting photos & sketches).
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_expense** (`live`, user) — Record or update spending in S$. Inputs: id?, item, amount, paid, category, room, vendor, date, paidBy, notes.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_idea** (`live`, user) — Add or update an idea. Inputs: id?, title, room, details, motivation, worries, pending, status, sourceUrl.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_product** (`live`, user) — Add or update a buy-list item: name, kind, room, rooms (several rooms with a qty each), status, necessity, brand, model, supplier, link, prices, qty, specs, size, colour, warranty, deliveryOn, dislikes, notes, imageUrl.
  Files: `server/lib/tools.mts` · Added 2026-12-11
- **Tool: save_room** (`live`, user) — Add or rename a room. Inputs: id?, name.
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_todo** (`live`, user) — Add or update a to-do. Inputs: id?, title (short), group, done, start, due, assignee, notes (details).
  Files: `server/lib/tools.mts` · Added 2026-12-04
- **Tool: save_worry** (`live`, user) — Add or update a worry about part of a room. Inputs: id?, room, part, worry, answer, status, idea, sourceUrl.
  Files: `server/lib/tools.mts` · Added 2026-12-10
- **Tool: update_home** (`live`, user) — Change home details: name, address, type, area, style, notes, budget, facts, links. Also sets the mood board's colour palette (name, colour, where it's used), and where north is on the floor plan (northDeg). And the home's pin on the map (pin: lat, lng).
  Files: `server/lib/tools.mts`, `src/board.ts` · Added 2026-12-04
- **Upload links for pictures from Claude** (`live`, user) — Pictures pasted into a Claude chat can't reach the connector, so its upload_link tool returns a signed link, valid for an hour, that adds pictures straight to one place: an ID's floor plan (ticking its checklist), meeting photos or quotation, an idea's or buy-list item's photos, or the inbox. Opening the link shows a small page to choose, drag or paste pictures; large screenshots and HEIC photos are converted to JPEG in the browser. Claude can also POST a picture file it can read to the same link.
  Files: `server/lib/upload.mts`, `server/api.mts`, `server/lib/tools.mts`, `server/mcp.mts` · Added 2026-12-13

## Data & Database
- **Bundled tour photos** (`live`, internal) — HDB show-flat photos for 10 rooms (6 cube faces, 4 views and thumbnails each) shipped as static files.
  Files: `public/tour`, `src/tour.ts` · Added 2026-12-09
- **Checklist collection** (`live`, internal) — Room checklist items are a collection (checklist) like the others: room, title, state (open, yes, no), options (name and state each), questions (text, group, hint, answer and the option it leans to), notes and order. Included in backups.
  Files: `src/types.ts`, `server/lib/store.mts` · Added 2026-12-18
- **D1 items table** (`live`, internal) — One row per item: items(col, id, data JSON, PRIMARY KEY (col, id)). Saves merge with SQLite json_patch inside the database, so two people saving at once don't overwrite each other.
  Files: `server/lib/store.mts` · Services: Cloudflare D1 · Added 2026-12-04
- **D1 meta table** (`live`, internal) — meta(key, value) holds the home details (merged with json_patch) and once/* keys for one-time OAuth codes.
  Files: `server/lib/store.mts` · Services: Cloudflare D1 · Added 2026-12-04
- **Data collections** (`live`, internal) — rooms, ideas, todos, expenses, renders, inbox, contacts, designers, worries, products, checklist, layouts, maintenance, plus the home record. Types in src/types.ts.
  Files: `server/lib/store.mts`, `src/types.ts` · Added 2026-11-16
- **Floor plan dimensions** (`live`, internal) — Room outlines and sizes in mm from HDB's 5-room Type 3 plan, with area calculation.
  Files: `src/plan.ts` · Added 2026-12-10
- **R2 photo bucket** (`live`, internal) — Photos, PDFs and renders stored in R2 (bu-reno-images) by id with their content type.
  Files: `server/lib/store.mts`, `wrangler.jsonc` · Services: Cloudflare R2 · Added 2026-12-04
- **Tables created on first use** (`live`, internal) — CREATE TABLE IF NOT EXISTS runs once per Worker instance, so a fresh database needs no migration step. _No migration files; the schema is schemaless JSON per item._
  Files: `server/lib/store.mts` · Added 2026-12-04
- **updatedAt timestamps** (`live`, internal) — Every save stamps updatedAt on the item or home record.
  Files: `server/lib/store.mts` · Added 2026-12-04

## Integrations & Third-party Services
- **Address opens Google Maps** (`live`, user) — The home address links to a Google Maps search.
  Files: `src/views/Home.tsx` · Services: Google Maps · Added 2026-11-16
- **Android share target** (`live`, user) — The installed app appears in Android's share sheet (manifest share_target); shared links open the Inbox and are saved.
  Files: `public/manifest.webmanifest`, `src/App.tsx` · Added 2026-11-16
- **Download photos from links** (`live`, internal) — Fetches a public image URL (type and size checked, 6 s timeout) into storage, used by oEmbed covers and the connector.
  Files: `server/lib/inbox.mts` · Added 2026-11-16
- **Gemini Interactions API client** (`live`, internal) — Plain fetch client for Gemini's Interactions API (image generation and JSON output), with store: false.
  Files: `server/lib/gemini.mts` · Services: Google Gemini · Env: `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL` · Added 2026-11-16
- **HDB virtual tour source** (`live`, user) — Link to HDB's original show-flat tour; its photos and doorway positions are the basis of the walk-through.
  Files: `src/tour.ts`, `src/views/Rooms.tsx` · Services: HDB · Added 2026-12-09
- **iPhone share Shortcuts** (`live`, user) — Documented Shortcuts post links or photos from the iOS share sheet to /api/inbox with the ingest token.
  Files: `README.md`, `server/api.mts` · Added 2026-11-16
- **Link previews for TikTok and YouTube** (`live`, user) — oEmbed lookups fill in caption, author and cover image (downloaded into storage) for TikTok and YouTube links; platform detected for Instagram, Xiaohongshu and other links. _Instagram publishes neither caption nor image, so Instagram links arrive bare. 6 s timeout._
  Files: `server/lib/inbox.mts` · Services: TikTok oEmbed, YouTube oEmbed · Added 2026-11-16
- **OneMap street map** (`live`, developer) — Map tiles from OneMap, Singapore's official map, which draws each HDB block with its number. Drawn with Leaflet, which loads only when a map is shown. No API key; the address is never sent.
  Files: `src/views/PinMap.tsx` · Services: OneMap · Added 2026-12-24
- **PDF previews (pdf.js)** (`live`, user) — First page of an uploaded PDF rendered to a JPEG in the browser for its card, and so a PDF floor plan can feed renders.
  Files: `src/pdf.ts` · Services: pdfjs-dist · Added 2026-12-10

## AI / ML
- **AI 360° render** (`live`, user) — Redesigns the room's six 360° photos one at a time, giving each the already-done neighbouring views so materials carry across seams; strict rules keep walls, windows and doors in place.
  Files: `server/lib/render.mts`, `server/index.ts` · Services: Google Gemini · Env: `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL` · Added 2026-12-10
- **AI idea suggestion** (`live`, user) — Reads a post's caption, note and up to 8 screenshots and returns a structured idea (room, title, details, motivation, worries, pending) using a JSON schema. _Default text model gemini-3.8-flash._
  Files: `server/api.mts`, `src/views/Inbox.tsx` · Services: Google Gemini · Env: `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL` · Added 2026-11-16
- **AI room render** (`live`, user) — Builds a brief from the home style, room and chosen ideas and sends it with the floor plan and up to 10 idea photos to Gemini's image model; 2K JPEG output. _Default image model gemini-nano-banana-2.1._
  Files: `server/lib/render.mts`, `server/lib/gemini.mts` · Services: Google Gemini · Env: `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL` · Added 2026-11-16
- **Render brief without a key** (`live`, user) — Without GEMINI_API_KEY, a render is saved as an error with its written brief, which can be copied into any image tool; Suggest idea is hidden.
  Files: `server/lib/render.mts`, `src/views/Rooms.tsx` · Env: `GEMINI_API_KEY` · Added 2026-11-16

## Notifications & Messaging
- **Designer follow-ups due** (`live`, user) — Tile on the IDs tab turns red and lists designers whose follow-up date has arrived.
  Files: `src/views/Designers.tsx` · Added 2026-12-04
- **Error toasts** (`live`, user) — Failed saves and other errors show as a toast (role=alert) for five seconds; the app then reloads state from the server.
  Files: `src/App.tsx`, `src/store.ts` · Added 2026-11-16
- **Import result message** (`live`, user) — After an import, a status message says how many items were saved and skipped, or that it stopped part-way and is safe to retry.
  Files: `src/views/Home.tsx` · Added 2026-11-16
- **Overdue to-dos** (`live`, user) — Due dates in the past are highlighted on open to-dos; the connector's overview lists overdue ones.
  Files: `src/views/Todos.tsx`, `server/lib/tools.mts` · Added 2026-11-16

## Security & Privacy
- **Connector error masking** (`live`, internal) — Unexpected tool errors are logged server-side and Claude gets a generic message; only deliberate user errors are passed through.
  Files: `server/mcp.mts`, `server/lib/tools.mts` · Added 2026-12-04
- **CORS on connector endpoints** (`live`, internal) — The MCP and OAuth endpoints answer preflight and allow cross-origin calls with Authorization and MCP headers.
  Files: `server/mcp.mts` · Added 2026-12-04
- **Hardened consent page** (`live`, internal) — The connector's consent page sends CSP frame-ancestors 'none' and X-Frame-Options: DENY, escapes all values and only redirects to registered return addresses.
  Files: `server/mcp.mts` · Added 2026-12-04
- **Input validation** (`live`, internal) — Ids match ^[A-Za-z0-9_-]{1,64}$, collections are allow-listed, upload types and sizes are checked, and text fields are length-capped.
  Files: `server/lib/store.mts`, `server/api.mts`, `server/lib/inbox.mts` · Added 2026-11-16
- **Mood board share link limits** (`live`, developer) — The share link is a random token checked in constant time; one link at a time, replaceable. The public routes return only the board (ideas' titles, notes, status and photos, room names, flat type and size, the 3D layout and its versions, finished 360° designs, and the shown details of Buy list items standing in the 3D view, without their notes) with prices stripped by default, and serve only photos of ideas on the board and of the 360° designs. Responses carry noindex. Everything else still needs a signed-in session. The block's location is included unless the map is hidden; the unit number never is. A name in the link is only for show: the random part alone is checked. The brief and the names, models and status of Buy list items go out only when switched on, never lines or facts marked 🔒.
  Files: `server/lib/board.mts`, `src/board.ts`, `server/lib/store.mts`, `src/sharedFlat.ts`, `server/api.mts` · Added 2026-12-15
- **No personal data in the repo** (`live`, developer) — .gitignore excludes .dev.vars, .env, backups and import files; all data lives in the Cloudflare account.
  Files: `.gitignore` · Added 2026-11-16
- **Not indexed by search engines** (`live`, internal) — robots noindex, nofollow meta tag on the app.
  Files: `index.html` · Added 2026-11-16
- **PKCE and redirect checks** (`live`, internal) — Authorisation requires S256 PKCE; redirect URIs must be https (or localhost); client metadata URLs must be public hosts.
  Files: `server/mcp.mts` · Added 2026-12-04
- **Safe file serving** (`live`, internal) — Images and PDFs are served only to signed-in users with X-Content-Type-Options: nosniff and private caching.
  Files: `server/api.mts` · Added 2026-11-16
- **Sign-in CSRF check** (`live`, internal) — Google's g_csrf_token double-submit cookie must match the posted form value.
  Files: `server/api.mts` · Added 2026-11-16

## Performance & Offline
- **Installable web app** (`live`, user) — Web app manifest (standalone, theme colour, koala builder icon in PNG sizes for iPhone and Android) lets the app be added to the home screen. _No service worker, so there is no offline mode._
  Files: `public/manifest.webmanifest`, `index.html`, `public/icon-48.png`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png` · Added 2026-11-16
- **Lazy-loaded thumbnails** (`live`, internal) — Thumbnails, idea covers, renders and document previews use loading="lazy"; tour views use small thumbnail files.
  Files: `src/ui.tsx`, `src/views/Rooms.tsx`, `src/views/Home.tsx` · Added 2026-11-16
- **Lighter 3D view** (`live`, internal) — Joins each piece into a few drawings, redraws only when something changes, remakes only the furniture you touch, and softens the picture slightly on devices that can't keep up. The 30-second refresh leaves alone whatever hasn't changed.
  Files: `src/snap3d.ts`, `src/views/Room3D.tsx`, `src/mesh3d.ts`, `src/store.ts` · Added 2026-12-28
- **pdf.js loaded on demand** (`live`, internal) — pdfjs-dist and its worker are dynamically imported only when a PDF is added.
  Files: `src/pdf.ts` · Added 2026-12-10
- **Photo compression before upload** (`live`, user) — Photos are resized to at most 1800 px and re-encoded as JPEG (quality 0.85) in the browser; GIFs and small JPEGs are sent as is.
  Files: `src/store.ts` · Added 2026-11-16
- **WebGL 360° viewer** (`live`, internal) — Custom WebGL shader renders the six cube photos with soft blending of overlaps to hide seams between separately edited faces, plus a floor overlay for sizes.
  Files: `src/pano.ts` · Added 2026-12-10

## Accessibility & Localisation
- **ARIA labels and roles** (`live`, user) — Dialogs use role=dialog and aria-modal, the nav marks the current tab with aria-current, toggles use aria-pressed, icon buttons have aria-label, toasts use role=alert.
  Files: `src/ui.tsx`, `src/App.tsx`, `src/views/Products.tsx` · Added 2026-11-16
- **Keyboard support** (`live`, user) — Escape closes dialogs, lightbox and tour; arrow keys page photos, turn the 360° view and move the compare divider.
  Files: `src/ui.tsx`, `src/views/Tour.tsx` · Added 2026-11-16
- **Mobile layout and safe areas** (`live`, user) — Responsive layouts at 760/640/560/520/420 px, bottom sheets on phones and safe-area insets for the bottom tab bar.
  Files: `src/styles.css`, `index.html` · Added 2026-11-16
- **Reduced motion** (`live`, user) — Spinners slow down when the system asks for reduced motion.
  Files: `src/styles.css` · Added 2026-11-16
- **Singapore money and dates** (`live`, user) — Amounts formatted as SGD with en-SG; dates shown en-SG; the connector uses Asia/Singapore for today's date. _English only; no translations._
  Files: `src/store.ts`, `src/ui.tsx`, `server/lib/tools.mts` · Added 2026-11-16

## Analytics & Logging
- **Who added what** (`live`, user) — Ideas, worries, designers, products, renders, inbox posts and log entries record the name of the person who added them.
  Files: `src/views/Rooms.tsx`, `server/lib/tools.mts`, `server/lib/inbox.mts` · Added 2026-11-16
- **Worker logs** (`live`, developer) — Cloudflare Workers observability is on; server errors, refused connector authorisations and client-metadata fallbacks are logged with console.error / console.log.
  Files: `wrangler.jsonc`, `server/api.mts`, `server/mcp.mts` · Services: Cloudflare Workers Logs · Added 2026-12-04

## Infrastructure & Deployment
- **Build and deploy scripts** (`live`, developer) — npm run build generates Worker types, type-checks app and server, and builds with Vite; npm run deploy runs wrangler deploy. Cloudflare's Git integration deploys on merge.
  Files: `package.json` · Services: Cloudflare Workers Builds · Added 2026-12-04
- **Cloudflare Worker hosting** (`live`, developer) — One Worker serves the API, the connector and the static app (assets with single-page-app fallback; Worker runs first for /api/*, /mcp, /oauth/*, /.well-known/*). _Moved from Netlify on 2026-12-04._
  Files: `wrangler.jsonc`, `server/index.ts` · Services: Cloudflare Workers · Added 2026-12-04
- **Database, bucket and workflow bindings** (`live`, developer) — D1 (DB), R2 (IMAGES) and Workflow (RENDER) bindings, created on first deploy; nodejs_compat flag.
  Files: `wrangler.jsonc` · Services: Cloudflare D1, Cloudflare R2, Cloudflare Workflows · Added 2026-12-04
- **Settings from Worker variables** (`live`, developer) — Settings read from the Worker env (dashboard Variables and Secrets, or .dev.vars locally); keep_vars stops deploys from removing them.
  Files: `server/lib/settings.mts`, `wrangler.jsonc` · Env: `GOOGLE_CLIENT_ID`, `ALLOWED_EMAILS`, `SESSION_SECRET`, `GEMINI_API_KEY`, `INGEST_TOKEN`, `GEMINI_IMAGE_MODEL`, `GEMINI_TEXT_MODEL`, `DEV`, `DEV_LOGIN_EMAIL` · Added 2026-12-04

## Developer Tooling & Testing
- **CLAUDE.md maintenance rule** (`live`, developer) — Tells future Claude sessions to update the Feature Log whenever a feature changes. AGENTS.md points other coding agents (such as OpenAI Codex) to CLAUDE.md.
  Files: `AGENTS.md`, `CLAUDE.md` · Added 2026-12-12
- **Feature Log generator** (`live`, developer) — npm run features:md checks src/data/features.json (unique ids, known categories, real file paths, no secret-looking values), sorts it and writes FEATURES.md.
  Files: `scripts/features-md.mjs`, `package.json` · Added 2026-12-12
- **Floor calibration grid** (`live`, developer) — Setting localStorage reno.floorDebug to an angle draws a calibration grid on the tour floor, used to fit room sizes.
  Files: `src/views/Tour.tsx`, `src/floor.ts` · Added 2026-12-10
- **Generated Worker types** (`live`, developer) — npm run types writes server/worker-configuration.d.ts from wrangler.jsonc (git-ignored).
  Files: `package.json` · Added 2026-12-04
- **Local dev server** (`live`, developer) — npm run dev builds and runs everything in wrangler dev with local D1, R2 and workflows; npm run dev:ui runs Vite with hot reload, proxying server paths to wrangler.
  Files: `package.json`, `vite.config.ts` · Added 2026-12-04
- **README setup guide** (`live`, developer) — Deploy, Google client, secrets, connector, share Shortcut and local dev instructions.
  Files: `README.md` · Added 2026-11-16
- **TypeScript type checks** (`live`, developer) — Strict TypeScript for the app (tsconfig.json) and the Worker (server/tsconfig.json), run in every build. _No tests, linter or formatter are set up._
  Files: `tsconfig.json`, `server/tsconfig.json`, `package.json` · Added 2026-11-16

## Planned / Partial
- **MCP resources and prompts** (`partial`, developer) — resources/list and prompts/list are answered with empty lists; only tools are offered.
  Files: `server/mcp.mts` · Added 2026-12-04

## Changelog
- 2027-01-02 — 3D view: pick the coffee machine (CitiZ Platinum or Essenza Mini) and water dispenser (Wellno Flo, Wells Slim One or Happie Joy) at real size, and move them along the dry pantry counter.
- 2027-01-02 — 3D view: 💍 ROM day, a layer showing our solemnisation at home with decorations, with our current layout hidden, cut to the built-ins or left on show.
- 2027-01-02 — Mood board: shows our brief and Buy list room by room, always up to date. A switch on the share link shows them to IDs too.
- 2027-01-02 — 3D view: HDB's DB box cupboard by the main door, with the Wi-Fi router inside; shoe storage stays below it.
- 2027-01-02 — 3D view: the tall unit beside the fridge now holds the oven, microwave and air fryer; the old one is gone and the dry pantry's counter runs round into the island. The Doors check no longer counts a bar handle as part of a door's thickness.
- 2027-01-02 — 3D view: tall unit at the kitchen entrance with the fridge after it; master bedroom U of carpentry wardrobes and a vanity beside the bed, with a false ceiling; both showers get a half wall with a niche, glass on top and a lower floor; electric toilets with a waterproof power point.
- 2027-01-02 — Brief tab: each room is its own card with a coloured header, icon and count.
- 2027-01-02 — Brief summary: compact 2x2 tiles, with the details in a note that opens on tap.
- 2027-01-02 — Brief tab: an editable summary at the top with budget, theme, kids and stay duration.
- 2027-01-02 — Brief tab: pick an area to see only its needs and wants, with its Buy list items underneath.
- 2027-01-02 — 3D view: our monogram in raised plaster under the dry pantry's wall light, over a low stone upstand.
- 2027-01-02 — 3D view: a wall light over the dry pantry counter in place of its top cabinets.
- 2027-01-02 — 3D view: 🪵 Vinyl floor switches between HDB's Royal Oak and white vinyl.
- 2027-01-02 — Brief tab: an editable list of needs and wants by room that can be copied to send to an ID.
- 2027-01-02 — 3D view: sintered stone on the kitchen wall behind the counter, matching the top; counters start in Dekton Keena until another stone is picked.
- 2027-01-02 — 3D view: the oven is in the tall unit under the microwave, with pot drawers under the hob instead.
- 2027-01-02 — 3D view: the entrance pebbles run up to the shoe cabinet's curved end.
- 2027-01-02 — 3D view: cove ceiling with a hidden light strip and downlights in the living room; the window settee is 450 mm high.
- 2027-01-02 — 3D view: the whole TV side is one flat 100 mm false wall with the TV flush in it, instead of 300 mm deep carpentry.
- 2027-01-02 — 3D view: reeded glass window in the entrance screen wall; the shoe cabinet's living room end is curved and the display cabinet beside it is gone.
- 2027-01-01 — 3D view: walk home from the lift, along the corridor and in through the main door; the model now stands on a white background.
- 2027-01-01 — 3D view: ✨ Render this view makes a photorealistic picture from wherever you stop.
- 2027-01-01 — 3D view: 🌗 Compare looks shows two looks side by side, such as Japandi and cream style, with a line to drag between them.
- 2027-01-01 — 3D view: cream style (奶油风) is the new look, with a 🎨 Look button to switch back to Japandi.
- 2027-01-01 — 3D view: 🚪 Doors shows the floor every door needs, opens them all at once and lists the ones that collide; the main door opens, the shoe cabinets tilt out and the yard pull-out faces the yard.
- 2027-01-01 — 3D view: the TV shows Happy New Year 2027 with fireworks over the bay, in place of the Christmas film.
- 2026-12-31 — 3D view: the gas heater's hot water pipes go to the two showers only, not the basins.
- 2026-12-31 — 3D walk-through: fixed the flashing picture that stayed on one view while the mouse turned.
- 2026-12-31 — 3D view: the screen wall and seat inside the main door, and a Totoro on the pebbles.
- 2026-12-31 — 3D view: pebble landscaping with stepping stones and a light strip inside the main door.
- 2026-12-31 — 3D view: pipes from the gas water heater to both bathrooms.
- 2026-12-31 — 3D walk-through: the view follows the mouse, W A S D still walks; Esc frees the mouse.
- 2026-12-31 — Room checklist: multiple-choice answers that work out which type they point to
- 2026-12-31 — 3D view: City Energy's gas water heater in the service yard, in four colours
- 2026-12-31 — IDs tab: a standing list of questions to ask, to open at every ID meeting
- 2026-12-31 — Fixed: renaming a checklist item (e.g. Hob to Stove) no longer hides its questions
- 2026-12-31 — Kitchen checklist: ready-made questions for Countertop, Hood, Fridge, Sink and Cabinets
- 2026-12-31 — Room checklist: questions to help decide each item, with our answers and which type they point to
- 2026-12-28 — 3D view: the Christmas film plays on the TV itself, not the panel or cabinet beside it
- 2026-12-28 — 3D view: watch how to do each maintenance task, step by step, through either person's eyes
- 2026-12-28 — Faster app: the 3D view draws far less, and refreshing in the background no longer rebuilds it
- 2026-12-28 — 3D view: try 30 sintered stone colours from Singapore suppliers on the kitchen top
- 2026-12-28 — 3D view: everyday accessories around the flat (toothbrushes, wok, towels, dishes), with a button to hide them all
- 2026-12-28 — 3D view: mirrors reflect the room, and the person whose eyes you're seeing through
- 2026-12-28 — Morning routine: choose whose eyes to watch through before or while it plays, with no walking by hand
- 2026-12-28 — 3D view: walk through as either of us, from their eye level or through their eyes in the routine
- 2026-12-28 — 3D view: furniture library with 110 real 3D models, shop links, and replacing any piece with others of its type
- 2026-12-28 — Morning routine: the two figures look like us
- 2026-12-28 — 3D view: play our morning routine with two animated figures
- 2026-12-28 — 3D view: 2D plan in place of the view from above; Sunlight shrinks to a slim bar while playing
- 2026-12-28 — 3D view: a Christmas film plays on the TV
- 2026-12-28 — 3D view: labels and block names are hidden until you switch them on.
- 2026-12-28 — 3D walk-through: the walking stick is on the left, the map on the right; the share link for IDs shows the window view too.
- 2026-12-28 — 3D view: look out of the windows at the estate from our own floor, and a small map in the corner while walking.
- 2026-12-27 — Furniture from online: read a shop's link, build a 3D model at its exact size (with a CAD file) and suggest spots in the flat, without AI.
- 2026-12-26 — New app icon: the upside-down koala builder, on the home screen, browser tab, sign-in and sidebar.
- 2026-12-26 — 3D view: both toilets are now the TOTO Washlet S5 (TCF34461GSG), with a lid that lifts.
- 2026-12-26 — Maintenance: tasks for the whole flat (132 in all), and the section folds to one line with a group per area.
- 2026-12-25 — Home: maintenance and prevention tasks with how often, filters, and their places highlighted on the floor plan.
- 2026-12-25 — Home: drag documents into folders, and tap a folder's name to rename it.
- 2026-12-25 — Home: folders for plans and documents; move each document with its folder menu.
- 2026-12-24 — 3D view: a hands-on guide to moving around; do each gesture to see the next.
- 2026-12-24 — 3D view: both bathroom doors are now HDB's folding door from the virtual tour.
- 2026-12-24 — 3D view: hold on a piece for its details; a tap now only opens doors, drawers and curtains.
- 2026-12-24 — 3D view: the top buttons tuck away behind Tools », hidden to begin with on a phone.
- 2026-12-24 — Mood board: removed the Our flat in 3D card; Open 3D view on Layout versions does the same.
- 2026-12-24 — Mood board share link: put your own name in the link; links already sent keep working.
- 2026-12-24 — 3D view: the carpentry over the shelter door opens together with the steel door; the shoe bench moves to the corner beside it, facing the living room.
- 2026-12-24 — 3D view: cold air from the aircon units, and two compressors on the ledge (System 3 + System 2).
- 2026-12-24 — Mood board share link: shows everything the board does (3D flat, virtual tour, layout versions, map), view-only.
- 2026-12-24 — Home and mood board: a map with a pin on our block, movable to the exact spot; optional on the share link.
- 2026-12-24 — 3D view: a sitting ledge at the far end of the master shower.
- 2026-12-24 — Mood board: layout versions, saved from the 3D view, each with its changes listed and drawn on the plan.
- 2026-12-24 — 3D view: 📷 Virtual tour opens the show-flat 360° walk-through at the same room.
- 2026-12-24 — 3D view: tap any piece to see its brand, price and specs from the Buy list, and hide it from there.
- 2026-12-24 — Mood board: opens the 3D view of the flat or any room (signed-in only).
- 2026-12-24 — 3D view: Shark TurboBlade fans in the living room and master bedroom, with their wind shown as a gradient.
- 2026-12-24 — 3D view: ☀️ Sunlight shows which windows the sun shines into, by day and time of year.
- 2026-12-24 — 3D view: kitchen cabinets, drawers, appliances and curtains open when tapped; hob-side cabinets now face the kitchen.
- 2026-12-24 — 3D view: carpentry from the entrance to the settee, a mahjong and gym room, a study with two adjustable desks, no ceiling fans, a kitchen corner fan and hood trunking.
- 2026-12-24 — 3D view: 👁 Layers shows or hides each item, and a CAD file (.dxf) download with a layer for each.
- 2026-12-24 — 3D view: the whole flat fitted out from our marked-up plan, with the Dreame X60 Master (no water tank) under the yard sink.
- 2026-12-23 — IDs: attach PDFs of the Wispr summary and transcript from the table, card or form.
- 2026-12-23 — IDs: a requirements checklist of nine things we need, ticked per ID, with a count on cards and in the table.
- 2026-12-23 — 3D view: the Samsung 12/8 kg washer dryer (WD12BB944DGBSP) modelled from its photos at its real size, in the service yard's left corner; tap its door to open it.
- 2026-12-23 — 3D view: the master bedroom's rough bed is now the Woosa adjustable king (no storage) with its curved headboard and quilted Mysa mattress.
- 2026-12-23 — 3D view: fixed the fridge's doors, which swung in through the cabinet; they now open out into the room.
- 2026-12-23 — 3D view: tap the fridge's doors to open and close them, with shelves, drawers and door bins inside.
- 2026-12-23 — 3D view: the Samsung 615 L side-by-side fridge (RS90F65D3FSS) modelled from its photos at its real size, standing in the kitchen.
- 2026-12-23 — 3D walk through: look around from the keyboard, Q / E to turn and R / F to look up and down.
- 2026-12-23 — 3D view: Measure snaps to corners and edges of walls, frames and furniture, with a switch to turn it off.
- 2026-12-23 — Walk-throughs (3D and 360°): + and − buttons to zoom; the 3D one also zooms by pinch, scroll and + / - keys.
- 2026-12-23 — IDs table: edit cells in place. Clearing a saved number or appointment now sticks after a reload.
- 2026-12-23 — IDs: remove a layout straight from the card or table.
- 2026-12-23 — IDs: each ID's layout beside its name, with attach and paste on the card and in the tables; photo pickers take PDFs.
- 2026-12-23 — 3D view: Walk through, to walk around the flat at eye level from room to room.
- 2026-12-21 — Claude connector: update_home can set where north is on the floor plan.
- 2026-12-21 — Floor plan: tap any feng shui, sun or wind icon (or legend chip) to see what it means.
- 2026-12-21 — Floor plan: ☯ feng shui bagua and ☀️ sun & wind overlays with an adjustable north arrow.
- 2026-12-21 — Spending: budget buckets (renovation, fittings, appliances, furniture) with suggested splits and own budgets, a starter list of items to price, and a getting-started guide when empty.
- 2026-12-19 — Photos: clicking a photo in a form opens it full size again instead of removing it.
- 2026-12-19 — Buy list: an item can go in several rooms with its own quantity in each; room filter, cards, table, room Furniture and checklist use the split; connector save_product takes rooms.
- 2026-12-18 — Checklist: drag an item by ⠿ onto another to nest it (e.g. Sofa material under Sofa), or above / below one to reorder.
- 2026-12-18 — Tap a room's name, or a checklist item or type, to edit it in place; the Rename buttons are gone.
- 2026-12-18 — Photos: paste a picture (Ctrl+V / ⌘V or 📋 Paste) or drop files onto any photo picker.
- 2026-12-18 — Checklist links: a drop panel appears while dragging an idea, the page scrolls near its edges, and ☑ Link on each idea card links without dragging.
- 2026-12-18 — Checklist: drag an idea onto a type (or an item) to link it; linked ideas show under the type and on the idea card.
- 2026-12-18 — Ideas: Archive to hide an idea without deleting it; Show archived to see and bring them back.
- 2026-12-18 — Rooms: a checklist per room (tick or strike out each item and its types, suggested lists per room), the room's confirmed furniture, and a Furniture view replacing the Buy list tab.
- 2026-12-18 — 3D view: Buy list sofas are drawn as real sofas (cushions, bolster or box arms, wood frame or legs) instead of boxes.
- 2026-12-16 — 3D view: 📏 Measure, a ruler to measure between any two points in a room or the whole flat.
- 2026-12-16 — Ideas: a Remove button on each idea card.
- 2026-12-16 — AGENTS.md points other coding agents (such as OpenAI Codex) to CLAUDE.md, so they follow the same rules.
- 2026-12-16 — 3D view: Arrange to move and turn furniture, and place confirmed Buy list items at their real size (layout saved for both).
- 2026-12-16 — 3D view: the whole flat and every room, measured from the SketchUp model; Whole flat in 3D on the Rooms tab.
- 2026-12-16 — 3D view: master bedroom walls, window and doors measured from a SketchUp model (clear 2.90 × 4.79 m, real wall thicknesses).
- 2026-12-15 — Rooms: 3D view of the master bedroom from the floor plan (first room; the rest of the flat to follow).
- 2026-12-15 — Buy list: Rooms view with the floor plan and one room's items at a time (shared with the mood board). Plan count bubbles now always show, including Living / Dining's.
- 2026-12-15 — Mood board plan: room names only (no sizes or dotted background), short names where a room is narrow.
- 2026-12-15 — Mood board: one room at a time under the plan instead of every idea at once, plus the style and a colour palette (editable, and settable from Claude with update_home).
- 2026-12-15 — Mood board: ideas and photos around the floor plan in the Rooms tab, plus a live read-only share link for IDs (prices hidden by default).
- 2026-12-14 — Buy list types: pop-up with types side by side, grouped by category; pick the pros and cons that matter and the rest are struck out.
- 2026-12-14 — Buy list: types sent as JSON text by the connector are stored as a list.
- 2026-12-14 — Buy list: types of each item with short pros and cons, generated by Gemini or set from Claude.
- 2026-12-13 — Rooms: the plan is now HDB's floor plan drawing, with tappable room boxes laid over it.
- 2026-12-13 — Rooms: the floor plan sits at the centre; tap a room to see its ideas.
- 2026-12-13 — Connector: upload_link gives a one-hour link to add pictures (e.g. an ID's floor plan) from a Claude chat.
- 2026-12-13 — IDs: checklist (Wispr summary, transcript, floor plan), floor plan and next appointment fields, and a column picker for the table.
- 2026-12-13 — IDs: Wispr Flow notes per ID — link, summary and full transcript, also savable from the connector.
- 2026-12-13 — Connector asks Claude to write ideas and notes as short bullets (max 3), no background or caveats.
- 2026-12-12 — IDs: each ID has its own timeline as a Gantt chart, plus meeting photos & sketches.
- 2026-12-12 — IDs: how sure we are (/10), offers with commit-by dates, and formatted meeting notes.
- 2026-12-12 — To-do sections are listed soonest first.
- 2026-12-12 — Live demo in Settings: a guided tour of every feature, like the Portfolio demos.
- 2026-12-12 — To-do timeline is now an interactive Gantt chart: drag to reschedule, zoom, collapsible sections, details card and Shift dates.
- 2026-12-12 — To-dos: short titles with + for details, start dates and a Timeline view; connector save_todo takes start.
- 2026-12-12 — Buy list: filter by necessity, cost, brand, supplier and more; sortable table columns.
- 2026-12-12 — Added the Feature Log (Settings), FEATURES.md and its generator.
- 2026-12-11 — Buy list: furniture & appliances with photos, specs, supplier and prices.
- 2026-12-10 — Connector: attach photos to ideas and start renders; share photos to the inbox.
- 2026-12-10 — 360° tour: compare design with the room as handed over (fade or split).
- 2026-12-10 — 360° tour: room sizes on the floor; PDFs in plans & documents.
- 2026-12-10 — 360° tour: mirrored to match the unit; floor plan with each room's dimensions.
- 2026-12-10 — Rooms: worries for each part of a room, also saved from Claude.
- 2026-12-10 — 360° walk-through of the flat and 360° renders that update it.
- 2026-12-09 — Rooms: HDB virtual tour views for each room.
- 2026-12-08 — IDs: scorecard per designer, aligned card fields and a table view.
- 2026-12-04 — Moved hosting from Netlify to Cloudflare; settings read from the Worker env.
- 2026-12-04 — Claude connector (MCP) with OAuth, client ID metadata documents and fallback.
- 2026-12-04 — IDs tab to log interior designers contacted.
- 2026-11-16 — Imports report what was saved; Google redirect sign-in instead of the pop-up.
- 2026-11-16 — First version of Reno HQ.
