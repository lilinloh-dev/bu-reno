/** Suggested checklist for each kind of room: the decisions to make (e.g. Fan) and the types to choose between. */

import type { CheckItem, CheckQuestion } from "./types";

type Template = [title: string, options: string[]][];

const FAN: [string, string[]] = ["Fan", [
  "Ceiling fan with light", "Ceiling fan without light", "DC ceiling fan (quiet, remote)", "Smart ceiling fan (app / voice)", "Bladeless ceiling fan",
  "Low-profile / hugger ceiling fan", "Standing (pedestal) fan", "Tower fan", "Air circulator", "Bladeless fan (fan + heater / purifier)",
  "Wall-mounted fan", "Table / desk fan", "Box fan", "Clip-on fan", "Misting fan", "No fan (aircon only)",
]];
const AIRCON: [string, string[]] = ["Aircon", [
  "System 4 (4 indoor units, 1 outdoor)", "System 3", "System 2", "Single split (wall-mounted)", "Inverter multi-split", "Ceiling cassette",
  "Ceiling concealed (ducted)", "Portable aircon", "Window unit", "Smart aircon (app control)", "Keep existing units",
]];
const CEILING_LIGHT: [string, string[]] = ["Ceiling lights", [
  "Recessed downlights", "Surface-mounted downlights", "LED panel", "Flush-mount ceiling light", "Semi-flush ceiling light", "Pendant",
  "Chandelier", "Cove / strip lights (false ceiling)", "Track lights", "Magnetic track lights", "Spotlights", "Smart bulbs / tunable white",
  "Light from the ceiling fan",
]];
const CURTAINS: [string, string[]] = ["Curtains / blinds", [
  "Day & night curtains", "Blackout curtains", "Dim-out curtains", "Sheer curtains only", "Ripple-fold curtains", "Pinch-pleat curtains",
  "Motorised curtains", "Roller blinds (blackout)", "Roller blinds (sunscreen)", "Zebra (combi) blinds", "Venetian blinds (aluminium)",
  "Venetian blinds (wood)", "Roman blinds", "Vertical blinds", "Honeycomb blinds", "Window film", "None",
]];
const FLOOR: [string, string[]] = ["Flooring", [
  "Keep HDB's original", "SPC vinyl (click)", "LVT vinyl (glue-down)", "Laminate", "Engineered wood", "Solid wood", "Homogeneous tiles",
  "Porcelain tiles (overlay)", "Large-format tiles", "Marble", "Terrazzo", "Microcement / screed", "Carpet",
]];
const RUG: [string, string[]] = ["Rug", ["Wool", "Jute / sisal", "Cotton flat-weave", "Washable rug", "Shaggy", "Low-pile synthetic", "Cowhide", "Round rug", "Runner", "No rug"]];
const WALL_DECOR: [string, string[]] = ["Wall decor", ["Framed art", "Photos / gallery wall", "Canvas print", "Mirror", "Wall shelves", "Tapestry / textile", "Wall sticker / decal", "Feature wall paint", "Nothing"]];
const PLANTS: [string, string[]] = ["Plants", ["Real plants", "Fake plants", "Dried flowers", "Hanging planters", "Terrarium", "None"]];
const BIN: [string, string[]] = ["Trash bin", ["Pedal bin", "Sensor bin", "Swing-lid bin", "Open basket", "Pull-out bin in cabinet", "Recycling / sorting bin"]];
const AIR: [string, string[]] = ["Air quality", ["Air purifier", "Dehumidifier", "Humidifier", "Purifier + fan combo", "Aircon with purifier", "None"]];

const BEDROOM: Template = [
  ["Bed frame", [
    "Platform bed", "Storage bed (hydraulic lift-up)", "Storage bed (drawers)", "Divan bed", "Upholstered bed", "Wooden slat bed",
    "Metal frame bed", "Floating bed", "Built-in carpentry platform", "Japanese floor / tatami bed", "Bunk bed", "Loft bed", "Day bed",
    "Trundle bed", "Murphy (wall) bed", "Adjustable / electric bed",
  ]],
  ["Bed size", ["Single", "Super single", "Queen", "King", "Super king"]],
  ["Mattress", ["Pocket spring", "Hybrid (spring + foam)", "Memory foam", "Latex", "Bonnell spring", "Coconut coir", "Gel foam (cooling)", "Mattress topper only"]],
  ["Pillows", ["Down / feather", "Memory foam", "Latex", "Microfibre", "Buckwheat", "Contour (neck)", "Body pillow"]],
  ["Bedding", ["Cotton sheets", "Bamboo sheets", "Linen sheets", "Tencel sheets", "Microfibre sheets", "Comforter", "Duvet + cover", "Quilt", "Light blanket"]],
  ["Headboard", ["Upholstered", "Wooden panel", "Fluted panel", "Built-in with shelves / storage", "Feature wall as headboard", "Cane / rattan", "Wallpaper panel", "No headboard"]],
  ["Wardrobe", [
    "Built-in, swing doors", "Built-in, sliding doors", "Built-in, glass doors", "Walk-in wardrobe", "Open wardrobe / hanging rail",
    "Freestanding wardrobe", "Fabric (portable) wardrobe", "Wardrobe with built-in dressing table", "Wardrobe with mirror door",
  ]],
  ["Bedside tables", ["Nightstand with drawers", "Floating nightstand", "Built into the headboard", "Small side table", "Wall-mounted shelf", "Stool as side table", "Only one side", "None"]],
  ["Bedside lamps", ["Table lamps", "Wall sconces", "Pendants hung by the bed", "Swing-arm wall lamps", "LED strip behind headboard", "Reading lights on the headboard", "None"]],
  ["Standing lamp", ["Arc floor lamp", "Tripod floor lamp", "Torchiere (uplight)", "Paper lantern", "Reading lamp", "None"]],
  FAN, AIRCON, CEILING_LIGHT, CURTAINS,
  ["Dressing table", ["Freestanding vanity", "Built-in with the wardrobe", "Floating (wall-mounted)", "Combined with the desk", "Vanity with lighted mirror", "None"]],
  ["Desk", ["Built-in study table", "Freestanding desk", "Height-adjustable (standing) desk", "Wall-mounted fold-down desk", "L-shaped desk", "Writing desk (small)", "None"]],
  ["Desk chair", ["Ergonomic office chair", "Dining-style chair", "Gaming chair", "Stool", "Kneeling chair", "None"]],
  ["Desk lamp", ["LED task lamp", "Architect (swing-arm) lamp", "Clamp lamp", "Monitor light bar", "None"]],
  ["Full-length mirror", ["Standing (floor) mirror", "Wall-mounted", "On the wardrobe door", "Over-the-door", "None"]],
  ["Storage", ["Under-bed boxes", "Chest of drawers", "Ottoman / storage bench", "Floating shelves", "Overhead cabinets", "Bookshelf", "Pegboard"]],
  ["Clothes hamper", ["Fabric hamper", "Rattan basket", "Pull-out in the wardrobe", "2-compartment (lights / darks)", "None"]],
  ["Seating", ["Accent chair", "Bench at the end of the bed", "Window seat", "Bean bag", "None"]],
  FLOOR, RUG, AIR, WALL_DECOR, PLANTS,
  ["Small trash bin", ["Pedal bin", "Open basket", "Sensor bin", "None"]],
];

const LIVING: Template = [
  ["Sofa", [
    "3-seater", "2-seater", "L-shaped sectional", "U-shaped sectional", "Modular sofa", "Sofa bed", "Recliner sofa", "Chaise sofa",
    "Corner sofa", "Loveseat", "Low (floor) sofa", "Built-in bench seating",
  ]],
  ["Sofa material", ["Fabric", "Performance / pet-friendly fabric", "Full leather", "Half leather", "Leathaire / tech fabric", "Velvet", "Bouclé", "Linen", "Corduroy", "Removable, washable covers"]],
  ["Armchairs", ["Two armchairs", "One accent chair", "Lounge chair + ottoman", "Rocking chair", "Recliner", "Pouf / ottoman", "None"]],
  ["Throw pillows & blankets", ["Cushions", "Throw blanket", "Bolsters", "Floor cushions", "None"]],
  ["Coffee table", [
    "Round", "Oval", "Rectangular", "Square", "Nesting tables", "Lift-top", "With storage / drawers", "Marble / sintered stone top",
    "Glass top", "Solid wood", "Ottoman as coffee table", "None",
  ]],
  ["Side tables", ["C-shaped (slides under sofa)", "Round side table", "Nesting side tables", "Side table with storage", "Plant stand", "None"]],
  ["TV", ["TV on a console", "Wall-mounted TV", "Frame / art-mode TV", "Projector + pull-down screen", "Projector on a painted wall", "Short-throw projector", "No TV"]],
  ["TV size", ["55\"", "65\"", "75\"", "85\"", "98\"+"]],
  ["TV wall / console", [
    "Floating console", "Floor-standing console", "Full-height built-in feature wall", "Fluted panel wall", "Sintered stone feature wall",
    "Open shelving around TV", "Hidden cables in wall / trunking", "None",
  ]],
  ["Sound", ["Soundbar", "Soundbar + subwoofer", "Bookshelf speakers", "Home theatre (5.1 / Atmos)", "Smart speaker", "TV speakers only"]],
  ["Bookshelf / display", ["Built-in shelving", "Freestanding bookshelf", "Floating shelves", "Glass display cabinet", "Wall niche", "Ladder shelf", "Cubby shelf", "None"]],
  ["Shelf decor", ["Books", "Fake plants", "Vases", "Candles / diffusers", "Photo frames", "Sculptures", "Collectibles display"]],
  ["Feature wall", ["Fluted panels", "Wainscoting", "Limewash paint", "Wallpaper", "Wood slats", "Accent paint", "Stone / tile cladding", "None"]],
  FAN, AIRCON, CEILING_LIGHT,
  ["Floor lamp", ["Arc floor lamp", "Tripod floor lamp", "Torchiere (uplight)", "Paper lantern", "Reading lamp", "LED corner lamp", "None"]],
  CURTAINS, RUG, FLOOR, AIR, WALL_DECOR, PLANTS,
  ["Storage", ["Sideboard", "Console table", "Built-in cabinet", "Storage baskets", "Ottoman with storage"]],
];

const DINING: Template = [
  ["Dining table", [
    "Round", "Rectangular", "Oval", "Square", "Extendable", "Bar-height / high table", "Drop-leaf (folding)", "Banquette / booth",
    "Kitchen island as dining", "Sintered stone top", "Solid wood", "Marble", "Glass top",
  ]],
  ["Dining table size", ["2 seats", "4 seats", "6 seats", "8 seats"]],
  ["Dining chairs", [
    "4 chairs", "6 chairs", "Bench + chairs", "Built-in banquette", "Bar stools", "Upholstered chairs", "Wooden chairs", "Rattan / cane chairs",
    "Plastic / moulded chairs", "Mixed / mismatched chairs", "Stackable chairs",
  ]],
  ["Light over the table", ["Single pendant", "Cluster of pendants", "Linear pendant", "Chandelier", "Track spotlights", "Downlights only"]],
  ["Sideboard", ["Freestanding sideboard", "Built-in with pantry", "Floating cabinet", "Bar / wine cabinet", "Display cabinet", "None"]],
  ["Table setting", ["Placemats", "Table runner", "Tablecloth", "Coasters", "Centrepiece"]],
  ["Dining area rug", ["Washable rug", "Flat-weave", "No rug"]],
  WALL_DECOR,
];

const KITCHEN: Template = [
  ["Layout", ["L-shaped", "Galley (parallel)", "Straight (one wall)", "U-shaped", "With island", "With peninsula / breakfast bar", "Open kitchen", "Closed kitchen"]],
  ["Kitchen door / partition", ["Sliding glass door", "Swing door", "Folding door", "Glass partition (fixed)", "Open (no door)"]],
  ["Countertop", ["Quartz", "Sintered stone", "Solid surface", "Granite", "Compact laminate", "Stainless steel", "Marble", "Porcelain slab", "Butcher block (wood)"]],
  ["Cabinets", ["Laminate", "Lacquer / spray paint", "Melamine", "Aluminium", "Glass doors", "Wood veneer", "Handleless (J-pull / push)", "Open shelves", "Two-tone (top / bottom)"]],
  ["Backsplash", ["Subway tiles", "Large-format tiles", "Glass panel", "Same slab as the countertop", "Stainless steel", "Mosaic tiles", "Pegboard / rail system"]],
  ["Sink", ["Undermount single bowl", "Undermount double bowl", "Top-mount", "Workstation sink", "Granite composite", "Stainless steel", "Ceramic / fireclay", "Bowl and a half"]],
  ["Kitchen tap", ["Pull-out", "Pull-down", "Fixed spout", "Touch / sensor tap", "Filter tap (3-way)", "Instant boiling-water tap", "Wall-mounted tap"]],
  ["Hob", ["Induction", "Gas", "Hybrid (gas + induction)", "Ceramic", "Domino (modular) hobs", "Portable induction", "2 burners", "3 burners"]],
  ["Hood", ["Chimney hood", "Slimline hood", "Built-in / integrated", "Island hood", "Downdraft", "Hob + hood combo"]],
  ["Oven", ["Built-in oven", "Steam oven", "Combi steam oven", "Microwave combi oven", "Countertop oven", "Air fryer oven", "None"]],
  ["Microwave", ["Countertop", "Built-in", "Combi with oven / grill", "None"]],
  ["Fridge", ["French door", "Side-by-side", "Top freezer", "Bottom freezer", "Multi-door", "Built-in / integrated", "Single door", "Fridge with water / ice dispenser"]],
  ["Dishwasher", ["Freestanding 60 cm", "Built-in 60 cm", "Slim 45 cm", "Countertop", "None"]],
  ["Drinking water", ["Under-sink filter", "Hot & cold dispenser", "Instant hot-water dispenser", "Filter tap", "Filter jug", "Countertop RO filter", "Boil tap water"]],
  ["Rice cooker", ["Induction (IH)", "Pressure IH", "Micom (fuzzy logic)", "Basic", "Multi-cooker", "None"]],
  ["Air fryer", ["Single basket", "Dual basket", "Oven-style", "Built into the oven / microwave", "None"]],
  ["Coffee", ["Capsule machine", "Espresso machine", "Bean-to-cup", "Drip", "Pour-over / French press", "None"]],
  ["Kettle", ["Electric kettle", "Temperature-control kettle", "Stovetop kettle", "Instant hot dispenser instead"]],
  ["Small appliances", ["Toaster", "Blender", "Stand mixer", "Hand mixer", "Food processor", "Slow cooker", "Pressure cooker", "Steamer", "Bread maker", "Juicer"]],
  ["Storage", [
    "Pull-out pantry", "Magic corner", "Tall larder unit", "Deep drawers instead of doors", "Open shelves", "Dish rack in a cabinet",
    "Spice pull-out", "Appliance garage", "Overhead lift-up doors",
  ]],
  ["Kitchen lights", ["Under-cabinet strip lights", "Downlights", "Pendants over island", "Track lights", "Sensor lights in cabinets"]],
  ["Cookware", ["Non-stick", "Stainless steel", "Cast iron", "Carbon steel wok", "Induction-ready set"]],
  ["Utensils", ["Cooking utensils", "Knife set", "Chopping boards", "Mixing bowls", "Measuring tools"]],
  ["Dishes & cutlery", ["Plates & bowls", "Cutlery", "Chopsticks", "Glasses & mugs", "Wine glasses", "Serving dishes", "Food containers"]],
  BIN, FLOOR,
];

const BATHROOM: Template = [
  ["Retile", ["Overlay new tiles", "Hack and retile", "Keep HDB's tiles", "Matte / anti-slip floor", "Large-format wall tiles", "Feature wall tiles"]],
  ["Shower", ["Rain shower + hand shower", "Hand shower only", "Shower panel / column", "Thermostatic mixer", "Concealed mixer", "Exposed shower set"]],
  ["Water heater", ["Storage heater", "Instant heater", "Heat pump", "Gas heater", "Solar", "Shared storage heater for 2 baths"]],
  ["Shower screen", ["Fixed glass panel", "Sliding glass door", "Swing glass door", "Bi-fold door", "Shower curtain", "None (walk-in)"]],
  ["Toilet bowl", ["One-piece", "Two-piece", "Wall-hung", "Rimless", "Smart toilet", "Back-to-wall"]],
  ["Bidet", ["Bidet spray", "Electronic bidet seat", "Non-electric bidet seat", "None"]],
  ["Basin", ["Vanity with cabinet", "Countertop vessel", "Undermount", "Semi-recessed", "Wall-hung", "Pedestal", "Integrated basin + top"]],
  ["Basin tap", ["Single lever", "Tall tap for vessel basin", "Wall-mounted", "Sensor tap", "Two-handle"]],
  ["Vanity cabinet", ["Floating", "Floor-standing", "Open shelf", "None"]],
  ["Mirror", ["Plain mirror", "Mirror cabinet", "LED mirror", "LED mirror cabinet", "Anti-fog mirror", "Round mirror"]],
  ["Ventilation", ["Exhaust fan", "Window only", "Exhaust fan + light", "Bathroom dryer / heater"]],
  ["Storage", ["Wall niche in the shower", "Over-toilet shelf", "Corner shelf", "Shower caddy", "Tall cabinet", "Under-basin organiser"]],
  ["Towel rail", ["Heated towel rail", "Towel bar", "Hooks", "Towel ring", "Freestanding ladder"]],
  ["Accessories", ["Soap dispenser", "Toilet roll holder", "Toothbrush holder", "Bath mat", "Toilet brush", "Grab bar"]],
  ["Towels", ["Bath towels", "Hand towels", "Washcloths", "Bath robes"]],
  ["Toiletries", ["Soap, shampoo, conditioner", "Hand soap containers", "Refill bottles"]],
  ["Hair dryer", ["Wall-mounted", "Handheld", "Dyson-type", "None"]],
  ["Bathroom lights", ["Downlights", "Ceiling light", "Mirror light", "Strip light in niche"]],
  BIN,
];

const LAUNDRY: Template = [
  ["Washing machine", ["Front load", "Top load", "Washer-dryer combo", "Compact / slim front load"]],
  ["Dryer", ["Heat pump dryer", "Condenser dryer", "Vented dryer", "Gas dryer", "Washer-dryer combo instead", "None (air dry)"]],
  ["Washer & dryer placement", ["Stacked (with stacking kit)", "Side by side", "Built into a cabinet", "Under a countertop"]],
  ["Laundry rack", ["Ceiling pulley rack", "Motorised ceiling rack", "Retractable wall rack", "Standing rack", "Bamboo pole holders outside", "Foldable rack"]],
  ["Utility sink", ["Ceramic sink", "Stainless steel sink", "With washboard", "None"]],
  ["Storage", ["Utility cabinet", "Open shelves", "Broom / mop cupboard", "Overhead cabinets", "Rolling cart"]],
  ["Ironing", ["Iron + ironing board", "Wall-mounted ironing board", "Garment steamer", "Steam closet (clothes care cabinet)", "None"]],
  ["Detergent", ["Detergent pods", "Liquid detergent", "Powder", "Auto-dose in the washer", "Dryer sheets", "Fabric softener"]],
  ["Laundry baskets", ["Laundry basket", "Collapsible basket", "Rolling cart", "Hamper with sorting"]],
  ["Cleaning tools", ["Mop & bucket", "Spin mop", "Broom & dustpan", "Steam mop", "Wet & dry vacuum"]],
  ["Dehumidifier", ["Dehumidifier", "Dryer only", "None"]],
];

const ENTRANCE: Template = [
  ["Main door", ["Keep HDB's door", "New fire-rated laminate door", "Solid timber door", "Repaint / reskin", "Pivot door"]],
  ["Digital lock", ["Fingerprint", "Face recognition", "PIN code", "Card / key fob", "Push-pull lock", "With app / remote unlock", "Lock on gate too", "Keep a key lock"]],
  ["Gate", ["Mild steel gate", "Laser-cut design gate", "Aluminium gate", "Gate with digital lock", "Keep HDB's gate", "No gate"]],
  ["Shoe cabinet", ["Full-height cabinet", "Floating with bench", "Open shoe rack", "Shoe bench", "Tilt-out cabinet", "Cabinet with ventilation", "Outside in the corridor"]],
  ["Seat", ["Built-in bench", "Stool", "None"]],
  ["Mirror", ["Full-length mirror", "Half mirror", "Mirror on cabinet door", "None"]],
  ["Hooks & keys", ["Key hooks", "Key tray", "Coat hooks", "Mail / letter holder"]],
  ["Doorbell", ["Video doorbell", "Peephole camera", "Wireless bell", "Keep HDB's bell"]],
  ["Umbrella stand", ["Umbrella stand", "Hooks", "None"]],
  ["Doormat", ["Coir mat", "Rubber mat", "Washable mat", "Custom-printed mat"]],
  ["Entrance light", ["Downlight", "Motion-sensor light", "Feature pendant"]],
];

const CORRIDOR: Template = [
  ["Corridor lights", ["Downlights", "Strip lights", "Wall sconces", "Motion-sensor lights"]],
  ["Corridor storage", ["Built-in cabinet", "Shallow shelves", "None"]],
  ["Runner rug", ["Runner", "None"]],
  WALL_DECOR,
];

const WHOLE: Template = [
  ["Wifi", ["Mesh system", "Single router", "Router + access points", "Wired ethernet to rooms", "Wifi 7"]],
  ["Smart home", ["Google Home", "Amazon Alexa", "Apple Home", "Zigbee / Matter hub", "Xiaomi / Aqara", "None"]],
  ["Switches", ["Standard switches", "Smart switches", "Matte black", "Brass / gold", "Hidden / flush switches", "Scene panels"]],
  ["Power points", ["Extra power points", "USB / USB-C sockets", "Floor sockets", "Sockets in cabinets", "Pop-up sockets"]],
  ["Light colour", ["Warm white (3000K)", "Neutral (4000K)", "Daylight (6000K)", "Tunable white", "Mix by room"]],
  ["Paint", ["Full repaint", "Selected walls only", "Keep HDB's paint", "Washable paint", "Limewash / special finish"]],
  ["Robot vacuum", ["Vacuum only", "Vacuum + mop", "Self-emptying dock", "Self-washing mop dock", "Plumbed-in dock", "None"]],
  ["Stick vacuum", ["Cordless stick", "Corded", "Wet & dry vacuum", "Handheld", "None"]],
  ["Security", ["Indoor camera", "Door camera", "Window sensors", "Alarm", "None"]],
  ["Safety", ["Fire extinguisher", "Fire blanket", "Smoke detector", "First aid kit", "Torch / emergency light"]],
  ["Hair dryer", ["Handheld", "Dyson-type", "Wall-mounted"]],
  ["Clothes care", ["Iron + board", "Garment steamer", "Steam closet"]],
  ["Spare linen", ["Sheet sets (2 per bed)", "Comforter / duvet set (2 per bed)", "Towels (4 per bed)", "Washcloths", "Hand towels"]],
  AIR,
];

const STUDY: Template = [
  BEDROOM.find(([t]) => t === "Desk")!, BEDROOM.find(([t]) => t === "Desk chair")!, BEDROOM.find(([t]) => t === "Desk lamp")!,
  ["Monitor", ["Single monitor", "Dual monitors", "Ultrawide", "Monitor arm", "Laptop stand only"]],
  ["Study storage", ["Bookshelf", "Floating shelves", "Drawer unit", "Pegboard", "Filing cabinet", "Overhead cabinets"]],
  ["Guest bed", ["Sofa bed", "Day bed", "Murphy (wall) bed", "Foldable mattress", "None"]],
  FAN, AIRCON, CEILING_LIGHT, CURTAINS, RUG, PLANTS,
];

/** Which suggested list fits a room, from its name or plan id. */
export function templateFor(room: { id: string; name: string }): { kind: string; items: Template } {
  const n = `${room.name} ${room.id}`.toLowerCase();
  if (/whole|home|general/.test(n)) return { kind: "whole home", items: WHOLE };
  if (/bath|toilet|wc|powder/.test(n)) return { kind: "bathroom", items: BATHROOM };
  if (/kitchen|pantry/.test(n)) return { kind: "kitchen", items: KITCHEN };
  if (/yard|laundry|utility/.test(n)) return { kind: "laundry", items: LAUNDRY };
  if (/living/.test(n) && /dining/.test(n)) return { kind: "living & dining", items: [...LIVING, ...DINING.filter(([t]) => !LIVING.some(([l]) => l === t))] };
  if (/living|lounge|family/.test(n)) return { kind: "living room", items: LIVING };
  if (/dining/.test(n)) return { kind: "dining room", items: DINING };
  if (/study|office|work/.test(n)) return { kind: "study", items: STUDY };
  if (/entrance|foyer|door|shoe/.test(n)) return { kind: "entrance", items: ENTRANCE };
  if (/corridor|hall|passage/.test(n)) return { kind: "corridor", items: CORRIDOR };
  if (/bed|master|guest|kid|room/.test(n)) return { kind: "bedroom", items: BEDROOM };
  return { kind: "room", items: [FAN, AIRCON, CEILING_LIGHT, CURTAINS, FLOOR, RUG, WALL_DECOR, PLANTS, BIN] };
}

/** Buy-list type for a checklist choice, when it's added to the furniture list. */
export function kindFor(text: string) {
  const t = text.toLowerCase();
  if (/\bfans?\b|aircon/.test(t)) return "Appliance";
  if (/light|lamp|chandelier|pendant|sconce/.test(t)) return "Lighting";
  if (/\btv\b|wifi|router|lock|camera|doorbell|speaker|soundbar|smart|monitor|projector|security|switch/.test(t)) return "Electronics";
  if (/fan|aircon|fridge|oven|hob|hood|wash|dryer|microwave|dishwasher|heater|cooker|fryer|kettle|coffee|toaster|blender|vacuum|purifier|dehumid|humidif|dispenser|filter|iron|steam|mixer|bidet/.test(t)) return "Appliance";
  if (/curtain|blind|rug|bedding|sheet|pillow|cushion|towel|mattress|blanket|duvet|comforter|mat\b/.test(t)) return "Soft furnishing";
  if (/decor|art|plant|mirror|centrepiece|vase|frame/.test(t)) return "Decor";
  return "Furniture";
}

/** The suggested types for an item typed in by hand (e.g. "fan"), from any room's list. */
export function suggestOptions(title: string): string[] {
  const t = title.trim().toLowerCase();
  for (const list of [BEDROOM, LIVING, DINING, KITCHEN, BATHROOM, LAUNDRY, ENTRANCE, CORRIDOR, WHOLE, STUDY]) {
    const hit = list.find(([x]) => x.toLowerCase() === t || x.toLowerCase().replace(/s$/, "") === t.replace(/s$/, ""));
    if (hit) return hit[1];
  }
  return [];
}

/** Starting questions for an item, by its title. They show until the item has questions of its own; the first change saves the list with it. */
const QUESTIONS: Record<string, CheckQuestion[]> = {
  hob: [
    { id: "hob-1", group: "How we cook", key: true, text: "Do we want wok hei or to toss a wok?", hint: "Induction heats fast, but it loses contact when you lift the pan. If you mostly stir-fry with the wok down, sear steak, boil or steam, it works well." },
    { id: "hob-2", group: "How we cook", key: true, text: "Do we use claypots, copper or round-bottomed woks?", hint: "These generally need gas. Induction needs flat, magnetic pans, so test yours with a fridge magnet." },
    { id: "hob-3", group: "How we cook", key: true, text: "Who else will cook here?", hint: "If parents will cook often, would they be comfortable with touch controls?" },
    { id: "hob-4", group: "How we cook", text: "How many pots do we run at once?", hint: "For 9-10 person dinners, check whether an induction hob can run every zone on high together. Many share power between zones." },
    { id: "hob-5", group: "How we cook", text: "What are the 5 dishes we cook most?", hint: "That would probably settle it." },
    { id: "hob-6", group: "How we live", text: "Who wipes the stove, and how much do we hate it?", hint: "Induction is one flat sheet of glass, while gas has grates and burners to scrub." },
    { id: "hob-7", group: "How we live", text: "How much does heat bother us?", hint: "In a closed kitchen, gas will make it noticeably warmer. Steak creates smoke on either, so you need a strong hood regardless." },
    { id: "hob-8", group: "How we live", text: "Do we walk away while cooking, or expect kids soon?", hint: "Induction has no flame and usually switches off without a pan, though the glass stays hot for a while." },
    { id: "hob-9", group: "How we live", text: "Would losing the stove in a power cut bother us?" },
    { id: "hob-10", group: "What else it affects", text: "Are we getting a gas heater or dryer anyway?", hint: "If so, you'll already have gas piping and a bill, so adding a gas hob is easier. If not, induction could let you skip gas and its exposed yellow pipes." },
    { id: "hob-11", group: "What else it affects", text: "Can our electrical supply handle it?", hint: "Ask the IDs whether the hob needs its own circuit, especially alongside an oven, electric dryer and aircon. A hybrid hob needs both gas and electrical points." },
  ],
  countertop: [
    { id: "countertop-1", group: "How we cook", key: true, text: "Do we put hot pots straight on the counter?", hint: "Sintered stone, porcelain and granite handle heat well. Quartz has resin in it and can scorch or crack, so it needs a trivet every time." },
    { id: "countertop-2", group: "How we cook", key: true, text: "Do we cook with turmeric, soy sauce or curry a lot?", hint: "Quartz and sintered stone barely absorb stains. Marble and wood stain easily, and granite needs sealing." },
    { id: "countertop-3", group: "How we cook", text: "How much clear prep space do we need?", hint: "Count what will live on the counter (rice cooker, air fryer, kettle), then see what's left for chopping." },
    { id: "countertop-4", group: "How we live", key: true, text: "Would small chips or scratches bother us?", hint: "Sintered stone and porcelain resist scratches but can chip at the edges. Solid surface scratches easily but can be sanded out." },
    { id: "countertop-5", group: "How we live", text: "Do visible joints bother us?", hint: "Long runs and L-shapes usually need a joint. Ask each ID where it would go. Solid surface joints are the least visible." },
    { id: "countertop-6", group: "How we live", text: "Light or dark, matte or glossy?", hint: "Dark and glossy tops show crumbs, water marks and fingerprints more. Look at a large sample under warm light." },
    { id: "countertop-7", group: "Budget and upkeep", text: "What does the full price include?", hint: "Compare the same length and thickness, and ask about the sink and hob cut-outs, edges, upstand, delivery and warranty." },
    { id: "countertop-8", group: "What else it affects", text: "Do we want the backsplash or an island in the same slab?", hint: "This affects how many slabs we need, so decide before the quote." },
  ],
  hood: [
    { id: "hood-1", group: "How we cook", key: true, text: "How often do we fry, sear or stir-fry?", hint: "The more smoke and oil, the stronger the hood needs to be. Compare airflow (m³/h) on the setting you'd really use, not only the boost figure." },
    { id: "hood-2", group: "How we cook", key: true, text: "Can the hood vent outside?", hint: "Ducting outside removes smoke, heat and smell. Recirculating hoods filter the air and put it back, so the heat stays and the charcoal filters need replacing. Ask the IDs what's allowed and possible." },
    { id: "hood-3", group: "How we cook", text: "Is the hood at least as wide as our hob?", hint: "A narrower hood misses smoke from the outer burners. Check the mounting height the maker gives for gas or induction." },
    { id: "hood-4", group: "How we live", key: true, text: "How much noise can we live with?", hint: "Compare the decibels at the speed you'd use daily, and listen to one in the showroom." },
    { id: "hood-5", group: "How we live", text: "Who cleans the filters, and how often?", hint: "Look for filters or oil cups that come off easily and can go in a dishwasher. Some models have a self-clean mode, but still need wiping." },
    { id: "hood-6", group: "How we live", text: "Will either of us bump our head on it?", hint: "Slanted and slimline hoods give more headroom. Stand under a display set with both of you." },
    { id: "hood-7", group: "What else it affects", text: "Do we want cabinets around it or a hood that stands out?", hint: "Built-in hoods look neater but use up cabinet space. The duct takes some too." },
    { id: "hood-8", group: "What else it affects", text: "Have we picked the hob first?", hint: "The hob's width and type set the hood's size and height. A hob and hood bundle may cost less." },
  ],
  fridge: [
    { id: "fridge-1", group: "How we cook", key: true, text: "How often do we buy groceries, and how much at a time?", hint: "A big weekly shop needs more room than topping up every few days. Check the litres of our current fridge and whether it feels full." },
    { id: "fridge-2", group: "How we cook", key: true, text: "Do we use the freezer or the fridge section more?", hint: "Meal prep and frozen food need deep freezer drawers. For fresh food, a bottom freezer keeps the fridge part at eye level." },
    { id: "fridge-3", group: "How we cook", text: "Do we need to fit wide things?", hint: "Pots, cakes and party platters fit French door and multi-door fridges better. Side-by-side shelves are narrow." },
    { id: "fridge-4", group: "How we live", key: true, text: "Will it fit the space with the doors fully open?", hint: "Measure width, depth and height, plus the air gap the maker asks for. Drawers often need the doors to open past 90 degrees, which a wall can block." },
    { id: "fridge-5", group: "How we live", text: "Can it get into the flat?", hint: "Measure the lift, main door, corridor and kitchen door against the fridge's size, with packaging." },
    { id: "fridge-6", group: "How we live", text: "Do we really want a water or ice dispenser?", hint: "It takes up space inside and needs cleaning and new filters. Some need a water pipe, others a tank you fill." },
    { id: "fridge-7", group: "Budget and upkeep", text: "What will it cost to run and repair?", hint: "It's on all day, so compare the energy label's yearly kWh. Also check the compressor warranty and local servicing." },
    { id: "fridge-8", group: "What else it affects", text: "Freestanding or built into the cabinets?", hint: "Built-in looks seamless but usually holds less, costs more and is harder to replace. Give the IDs the exact model before carpentry is measured." },
  ],
  sink: [
    { id: "sink-1", group: "How we cook", key: true, text: "What's the biggest thing we wash?", hint: "Take the wok, largest pot or oven tray and measure it. A large single bowl fits these. Two bowls are each smaller." },
    { id: "sink-2", group: "How we cook", key: true, text: "Will we have a dishwasher?", hint: "If yes, one bowl is usually enough. If you wash by hand, a second or half bowl helps with soaking and rinsing." },
    { id: "sink-3", group: "How we cook", text: "Where do wet dishes go?", hint: "Plan for a drying rack over the sink, in a cabinet or on the counter. A workstation sink has a ledge for racks and boards." },
    { id: "sink-4", group: "How we live", key: true, text: "How easy should it be to wipe down?", hint: "Undermount lets you sweep crumbs straight in. Top-mount has a rim that traps dirt, but is easier to replace." },
    { id: "sink-5", group: "How we live", text: "Would scratches, water marks or noise bother us?", hint: "Stainless steel is tough but shows marks, and thin ones are noisy. Granite composite hides scratches, though pale colours can stain. Ceramic can chip." },
    { id: "sink-6", group: "How we live", text: "Is the depth comfortable for both of us?", hint: "Too shallow splashes, too deep hurts your back. Try the height together in a showroom." },
    { id: "sink-7", group: "What else it affects", text: "What has to fit under the sink?", hint: "A water filter, bin or pull-out needs room next to the pipes. A deeper sink leaves less." },
    { id: "sink-8", group: "What else it affects", text: "Does it suit our countertop and tap?", hint: "Undermount sinks need a top that can be cut and polished at the edge. Choose the sink and tap before the top is made." },
  ],
  cabinets: [
    { id: "cabinets-1", group: "How we cook", key: true, text: "What do we need to store, and where will we use it?", hint: "List the pots, appliances, dry food and plates. Keep pots near the hob and plates near the sink." },
    { id: "cabinets-2", group: "How we cook", key: true, text: "Drawers or doors for the bottom cabinets?", hint: "Drawers show everything and save bending, but cost more. Doors are cheaper and fit tall items." },
    { id: "cabinets-3", group: "How we cook", text: "Which appliances stay out, and which are hidden?", hint: "Hidden ones need power points, air flow and a pull-out shelf in the cabinet." },
    { id: "cabinets-4", group: "How we live", key: true, text: "How much wiping will we do?", hint: "Laminate and matte finishes are easy to live with. Glossy and very dark doors show fingerprints. Open shelves collect dust and oil." },
    { id: "cabinets-5", group: "How we live", text: "Can both of us reach the top cabinets?", hint: "Going up to the ceiling adds storage and stops dust on top, but the highest shelf is only for things you rarely use." },
    { id: "cabinets-6", group: "How we live", text: "Handles or handleless?", hint: "Handles are easy to grab with wet hands. Handleless looks cleaner, but grooves collect dirt and push-open doors get smudged." },
    { id: "cabinets-7", group: "Budget and upkeep", key: true, text: "What are the boxes, hinges and runners made of?", hint: "Ask for the board type, the moisture resistance near the sink, the hinge and runner brand, and the warranty." },
    { id: "cabinets-8", group: "Budget and upkeep", text: "Where do we want to spend more?", hint: "Laminate is usually the best value. Spray paint, veneer and glass cost more, so you could use them on a few doors only." },
    { id: "cabinets-9", group: "What else it affects", text: "Are the hob, hood, oven, fridge and sink chosen?", hint: "Cabinets are built around their exact sizes, so pick models before the carpenter measures." },
  ],
};
/** Other names for the same items. */
const SAME: Record<string, string> = { stove: "hob", cooktop: "hob", cooker: "hob", "cooker hob": "hob", "counter top": "countertop", worktop: "countertop", "cooker hood": "hood", refrigerator: "fridge", "kitchen sink": "sink", cabinet: "cabinets", "kitchen cabinets": "cabinets" };
export function questionsFor(item: Pick<CheckItem, "title" | "questions">): CheckQuestion[] {
  const t = item.title.trim().toLowerCase();
  return item.questions || QUESTIONS[SAME[t] || t] || [];
}
/** Renaming keeps the starting questions, which go by the old name, by saving them with the item. */
export const renamed = (item: Pick<CheckItem, "title" | "questions">, title: string): Partial<CheckItem> => {
  const questions = questionsFor(item);
  return questions.length ? { title, questions } : { title };
};
