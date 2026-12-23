import { isDevelopmentMode } from "@/lib/development-access";
import type { DevelopmentEvent } from "@/lib/development-event-store";
import type { DevelopmentVenue } from "@/lib/development-venue-store";

export const JCC_VENUE_ID = "jcc-venue";
export const JCC_EVENT_ID = "jcc-christmas-show";
export const JCC_VENUE_NAME = "Jefferson Community Center";
export const JCC_EVENT_NAME = "Jefferson Community Center Christmas Show";

const VENUE_KEY = "eventscape-dev-venues:local-dev-org";
const EVENT_KEY = "eventscape-dev-events:local-dev-org";
const VENUE_LAYOUT_KEY = `eventscape-dev-venue-layout:${JCC_VENUE_ID}`;
const EVENT_LAYOUT_KEY = `eventscape-dev-event-layout:${JCC_EVENT_ID}`;
const SEED_FLAG = "eventscape-jcc-christmas-seeded-v1";

type TableSpec = {
  n: number;
  vendor: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

type FeatureSpec = {
  id: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
};

const VENDORS: Record<number, string> = {
  1: "Dianah & Devin Pinney",
  2: "Amy Dunn",
  3: "Charmed by Rebecca",
  4: "Susan Broadstreet",
  5: "Mission Maple",
  6: "Sheri Drees",
  7: "Jason Jewell",
  8: "Tara Kelner",
  9: "Tami Schubert",
  10: "Beth Irwin",
  11: "Dave Irwin",
  12: "Joseph Leonard",
  13: "Noelle Baker & Amber Roark",
  14: "Karen Roderick",
  15: "Julie Eckart",
  16: "Sue Castnlla",
  17: "Staci Furkovic",
  18: "Beth Winfrey",
  19: "Sandy Sprenger",
  20: "Diane Bates",
  21: "Lisa Stewart",
  22: "Mary Ann Marsh",
  23: "Rosemary Hope",
  24: "Barb Anthony",
  25: "Jolene Salo",
  26: "Senior table",
  27: "Leonard Dickens",
  28: "Shelby Gorski",
  29: "Richard Bittner",
  30: "Kelley Parton",
};

// One floor: lobby (tables 1-5) on the left, main hall (6-23) to the right,
// ramp hall (24-30) below the main hall. Entrance to MPR faces the hall doors.
const TABLES: TableSpec[] = [
  { n: 1, vendor: VENDORS[1], x: 48, y: 118, w: 78, h: 36 },
  { n: 2, vendor: VENDORS[2], x: 48, y: 178, w: 78, h: 36 },
  { n: 3, vendor: VENDORS[3], x: 48, y: 292, w: 78, h: 36 },
  { n: 4, vendor: VENDORS[4], x: 48, y: 352, w: 78, h: 36 },
  { n: 5, vendor: VENDORS[5], x: 292, y: 318, w: 96, h: 22 },
  { n: 14, vendor: VENDORS[14], x: 620, y: 56, w: 52, h: 28 },
  { n: 13, vendor: VENDORS[13], x: 688, y: 56, w: 64, h: 28 },
  { n: 12, vendor: VENDORS[12], x: 768, y: 56, w: 110, h: 28 },
  { n: 15, vendor: VENDORS[15], x: 612, y: 118, w: 28, h: 78 },
  { n: 16, vendor: VENDORS[16], x: 668, y: 168, w: 28, h: 86 },
  { n: 22, vendor: VENDORS[22], x: 716, y: 128, w: 78, h: 28 },
  { n: 21, vendor: VENDORS[21], x: 810, y: 128, w: 118, h: 28 },
  { n: 11, vendor: VENDORS[11], x: 980, y: 108, w: 52, h: 52 },
  { n: 20, vendor: VENDORS[20], x: 930, y: 176, w: 28, h: 88 },
  { n: 10, vendor: VENDORS[10], x: 980, y: 214, w: 52, h: 52 },
  { n: 17, vendor: VENDORS[17], x: 700, y: 268, w: 120, h: 28 },
  { n: 18, vendor: VENDORS[18], x: 836, y: 268, w: 70, h: 28 },
  { n: 19, vendor: VENDORS[19], x: 922, y: 268, w: 64, h: 28 },
  { n: 23, vendor: VENDORS[23], x: 612, y: 300, w: 28, h: 78 },
  { n: 6, vendor: VENDORS[6], x: 640, y: 400, w: 56, h: 28 },
  { n: 7, vendor: VENDORS[7], x: 712, y: 400, w: 100, h: 28 },
  { n: 8, vendor: VENDORS[8], x: 828, y: 400, w: 100, h: 28 },
  { n: 9, vendor: VENDORS[9], x: 944, y: 400, w: 56, h: 28 },
  { n: 24, vendor: VENDORS[24], x: 700, y: 500, w: 78, h: 32 },
  { n: 25, vendor: VENDORS[25], x: 800, y: 500, w: 78, h: 32 },
  { n: 30, vendor: VENDORS[30], x: 612, y: 548, w: 32, h: 88 },
  { n: 27, vendor: VENDORS[27], x: 760, y: 575, w: 88, h: 24 },
  { n: 28, vendor: VENDORS[28], x: 748, y: 612, w: 24, h: 72 },
  { n: 29, vendor: VENDORS[29], x: 612, y: 700, w: 70, h: 56 },
  { n: 26, vendor: VENDORS[26], x: 930, y: 710, w: 56, h: 48 },
];

const FEATURES: FeatureSpec[] = [
  { id: "front-doors", kind: "rect", x: 40, y: 36, w: 230, h: 28, label: "Front Doors" },
  { id: "tree", kind: "oak_tree", x: 62, y: 228, w: 44, h: 44, label: "TREE" },
  { id: "desk", kind: "rect", x: 214, y: 72, w: 78, h: 112, label: "Desk" },
  { id: "chinese-auction", kind: "rect", x: 224, y: 206, w: 92, h: 40, label: "Chinese Auction" },
  { id: "entrance-mpr", kind: "rect", x: 348, y: 246, w: 130, h: 36, label: "Entrance to MPR" },
  { id: "preschool", kind: "rect", x: 300, y: 356, w: 84, h: 52, label: "Preschool" },
  { id: "hall-doors", kind: "text", x: 548, y: 168, w: 52, h: 70, label: "DOORS" },
  { id: "unlabeled-top", kind: "rect", x: 980, y: 56, w: 28, h: 28, label: "Unlabeled" },
  { id: "unlabeled-mid", kind: "rect", x: 1044, y: 176, w: 28, h: 28, label: "Unlabeled" },
  { id: "unlabeled-end", kind: "rect", x: 1012, y: 372, w: 28, h: 84, label: "Unlabeled" },
  { id: "ramp-door", kind: "rect", x: 600, y: 456, w: 70, h: 26, label: "DOOR" },
  { id: "ramp", kind: "rect", x: 674, y: 456, w: 220, h: 26, label: "RAMP" },
  { id: "hall", kind: "text", x: 548, y: 600, w: 48, h: 70, label: "HALL" },
  { id: "table-16-arm", kind: "furn_table8", x: 668, y: 140, w: 64, h: 24, label: "16 extra" },
  { id: "table-27-arm", kind: "furn_table8", x: 848, y: 575, w: 24, h: 56, label: "27 extra" },
  { id: "table-29-arm", kind: "furn_table8", x: 686, y: 724, w: 48, h: 28, label: "29 extra" },
];

function tableElement(table: TableSpec, assigned: boolean) {
  const id = String(table.n);
  return {
    id,
    objectId: id,
    kind: "booth",
    x: table.x,
    y: table.y,
    w: table.w,
    h: table.h,
    rotation: 0,
    label: id,
    name: id,
    status: assigned ? "reserved" : "available",
    price: 0,
    category: null,
    vendor: assigned ? table.vendor : null,
    vendor_profile_id: assigned ? `jcc-vendor-${table.n}` : null,
    isElectric: false,
    isWater: false,
    isCorner: false,
    isPremium: false,
    size: "8ft table",
    variant: "table_8ft",
    locked: false,
    hidden: false,
    notes: assigned ? table.vendor : null,
    tags: [],
    checked_in: false,
    checked_in_at: null,
  };
}

function featureElement(feature: FeatureSpec) {
  return {
    id: feature.id,
    objectId: feature.id,
    kind: "placed",
    placedKind: feature.kind,
    x: feature.x,
    y: feature.y,
    w: feature.w,
    h: feature.h,
    rotation: 0,
    name: feature.label,
    label: feature.label,
    locked: false,
    hidden: false,
    notes: feature.label === "Unlabeled" ? "Unlabeled rectangle on the floor plan. No vendor listed." : null,
    tags: [],
    furniture: feature.kind.startsWith("furn_"),
    meta: {},
  };
}

function layoutElements(assigned: boolean) {
  return [
    ...TABLES.map((table) => tableElement(table, assigned)),
    ...FEATURES.map(featureElement),
  ];
}

const CANVAS = { w: 1140, h: 800 };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ensureJccChristmasDemo() {
  if (!isDevelopmentMode() || typeof window === "undefined") return;

  const venues = readJson<DevelopmentVenue[]>(VENUE_KEY, []);
  if (venues.length === 0) {
    venues.push({
      id: "local-dev-venue",
      name: "Development Venue",
      address_line1: "100 Market Street",
      city: "Your City",
      state: "ST",
      postal_code: "00000",
      parking_info: "Add parking details here.",
      utilities_info: "Add utilities details here.",
      notes: "Local-only venue for testing the blank workspace.",
      archived_at: null,
    });
  }
  if (!venues.some((venue) => venue.id === JCC_VENUE_ID)) {
    venues.push({
      id: JCC_VENUE_ID,
      name: JCC_VENUE_NAME,
      address_line1: null,
      city: null,
      state: null,
      postal_code: null,
      parking_info: null,
      utilities_info: null,
      notes: "Built-in test layout from the Jefferson Community Center floor plan. Tables are 8 ft spaces.",
      archived_at: null,
    });
    window.localStorage.setItem(VENUE_KEY, JSON.stringify(venues));
  }

  if (!window.localStorage.getItem(VENUE_LAYOUT_KEY)) {
    window.localStorage.setItem(VENUE_LAYOUT_KEY, JSON.stringify({
      id: `dev-layout-${JCC_VENUE_ID}`,
      name: `${JCC_VENUE_NAME} layout`,
      settings: { canvas: CANVAS },
      elements: layoutElements(false),
      updated_at: new Date().toISOString(),
    }));
  }

  const events = readJson<DevelopmentEvent[]>(EVENT_KEY, []);
  if (!events.some((event) => event.id === JCC_EVENT_ID)) {
    events.push({
      id: JCC_EVENT_ID,
      organization_id: "local-dev-org",
      name: JCC_EVENT_NAME,
      description: "Christmas show setup with 8 ft tables 1 through 30.",
      status: "draft",
      starts_at: null,
      ends_at: null,
      is_template: false,
      venue_id: JCC_VENUE_ID,
      applications_open: true,
      is_public: true,
      slug: "jcc-christmas-show",
    });
    window.localStorage.setItem(EVENT_KEY, JSON.stringify(events));
  }

  if (!window.localStorage.getItem(EVENT_LAYOUT_KEY)) {
    window.localStorage.setItem(EVENT_LAYOUT_KEY, JSON.stringify({
      eventId: JCC_EVENT_ID,
      venueId: JCC_VENUE_ID,
      name: `${JCC_EVENT_NAME} layout`,
      settings: { canvas: CANVAS },
      elements: layoutElements(true),
      updated_at: new Date().toISOString(),
    }));
  }

  window.localStorage.setItem(SEED_FLAG, "1");
}
