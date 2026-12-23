import { useState, useEffect, createContext, useContext, useMemo, useRef, useCallback } from "react";
import {
  MousePointer2, Hand, Square, Pentagon, Minus, Type, LayoutGrid,
  Route, Fence, Building2, ParkingCircle, Mic2, TreePine, Ruler,
  Wand2, ImagePlus, Undo2, Redo2, Save, Play, Search, Bell,
  ChevronRight, ZoomIn, ZoomOut, Grid3x3, Magnet, Layers3,
  ChevronDown, Package, BookTemplate, FolderOpen, Users,
  CalendarDays, CreditCard, Clock3, Ban, CheckCircle2,
  MessageSquare, Sparkles, Eye, EyeOff, Lock, Unlock,
  MoreHorizontal, Zap, Droplets, Star, X, Plus, PanelLeftClose,
  PanelLeftOpen, PanelRightClose, PanelRightOpen,
  AlignLeft, AlignCenter, AlignRight, AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter,
  SlidersHorizontal, Activity, Trash2, Copy,
  Footprints, Armchair, Circle as CircleIcon, RectangleHorizontal,
  Map as MapIcon, Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { fetchSatelliteImageForWorkspace } from "@/lib/workspace-background.functions";
import { VendorPickerDialog } from "./VendorPickerDialog";


// ΓöÇΓöÇΓöÇ Data context ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
type LayerRow = { id: string; name: string; color: string | null; visible: boolean; locked: boolean; kind: string };
type WorkspaceMode = "blank" | "example";
export type WorkspaceSaveState = {
  booths: Booth[];
  objects: PlacedObj[];
  background: { url: string; x: number; y: number; w: number; h: number; opacity: number; locked: boolean; label: string; rotation?: number } | null;
  canvas?: { w: number; h: number };
  rooms?: Array<{ id: string; name: string }>;
  defaultRoom?: string;
  roomLayoutVersion?: number;
};
export type WorkspaceCtx = {
  venueName: string;
  eventName: string;
  booths: Booth[] | null;
  layers: LayerRow[] | null;
  /** Placed non-booth objects loaded from persistence. Optional; empty by default. */
  objects?: PlacedObj[] | null;
  /** Initial background layer. */
  initialBackground?: WorkspaceSaveState["background"];
  /** Initial world canvas dimensions (world units). Optional; defaults to 1110├ù560. */
  initialCanvas?: { w: number; h: number };
  /** Optional room tabs. Absent on venues and shows that are a single floor. */
  initialRooms?: Array<{ id: string; name: string }>;
  defaultRoom?: string;
  roomLayoutVersion?: number;
  /** Blank is production default; examples must opt in explicitly. */
  workspaceMode?: WorkspaceMode;
  /** Read-only demo mode ΓÇö disables save/publish. */
  readOnly?: boolean;
  /** Save handler. When provided, receives full workspace snapshot. */
  onSave?: (state: WorkspaceSaveState) => Promise<void> | void;
  onPatchBooth?: (id: string, patch: Partial<Booth> & { staff_notes?: string; vendor_notes?: string }) => void;
  onCheckIn?: (id: string) => void;
  onCheckOut?: (id: string) => void;
  onOpenVendor?: (vendorProfileId: string) => void;
  onLayerToggle?: (id: string, patch: { visible?: boolean; locked?: boolean }) => void;
  /** Organization id ΓÇö required to enable vendor picker. */
  organizationId?: string;
  /** Assign or clear a vendor for a booth. Pass null to clear. */
  onAssignVendor?: (
    boothSdkId: string,
    args: { vendor_profile_id: string | null; vendor_name: string | null; category?: string | null },
  ) => void;
};
const WorkspaceDataContext = createContext<WorkspaceCtx | null>(null);
export function WorkspaceDataProvider({ value, children }: { value: WorkspaceCtx; children: React.ReactNode }) {
  return <WorkspaceDataContext.Provider value={value}>{children}</WorkspaceDataContext.Provider>;
}
function useWorkspaceCtx(): WorkspaceCtx | null {
  return useContext(WorkspaceDataContext);
}

// ΓöÇΓöÇΓöÇ Breakpoint ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function useBreakpoint() {
  const [w, setW] = useState(() => typeof window !== "undefined" ? window.innerWidth : 1200);
  useEffect(() => {
    const fn = () => setW(window.innerWidth);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);
  return { isMobile: w < 768, isTablet: w >= 768 && w < 1280, isDesktop: w >= 1280 };
}

// ΓöÇΓöÇΓöÇ Types ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
type BoothStatus = "available" | "reserved" | "paid" | "pending" | "sponsor" | "unavailable";
type Mode = "design" | "operations";
type RentalVariant =
  | "standard_booth"
  | "table_6ft"
  | "table_8ft"
  | "round_table"
  | "food_truck_space";
type Tool =
  | "select" | "pan" | "rect" | "polygon" | "line" | "text"
  | "booth"  | "road" | "walkway" | "fence"  | "building" | "parking"
  | "stage"  | "tree" | "measure" | "ai"    | "image"
  | "table6" | "table8" | "tableRound" | "chair"
  // Extended library kinds
  | "pavilion" | "tent" | "ticket_booth" | "info_booth" | "food_truck"
  | "restroom" | "atm" | "trash" | "bench" | "picnic_table"
  | "electrical" | "generator" | "water_hookup" | "sewer"
  | "oak_tree" | "pine_tree" | "shrub" | "flower_bed"
  | "cocktail_table" | "service_road" | "emergency_lane"
  // Rental Options (all create a Rentable Space / Booth object)
  | "rental_standard" | "rental_table6" | "rental_table8"
  | "rental_round" | "rental_foodtruck"
  // Furniture (non-rentable venue furniture)
  | "furn_table4" | "furn_table6" | "furn_table8" | "furn_tableRound"
  | "furn_cocktail" | "furn_banquet"
  | "furn_folding_chair" | "furn_banquet_chair" | "furn_ceremony_chair" | "furn_bar_stool"
  | "furn_display_table" | "furn_display_rack" | "furn_display_shelf" | "furn_podium"
  | "furn_couch" | "furn_bench" | "furn_picnic"
  // Building features (non-rentable)
  | "door" | "double_door" | "ramp" | "hallway" | "area";
type Sheet = "objects" | "layers" | "inspector" | null;

interface Booth {
  id: string; row: string; col: number;
  x: number;  y: number;  w: number;  h: number;
  status: BoothStatus;
  vendor?: string; category?: string;
  vendor_profile_id?: string | null;
  price: number; electric: boolean; water: boolean;
  corner: boolean; premium: boolean; size: string;
  variant?: RentalVariant;
  rotation?: number;
  locked?: boolean;
  notes?: string;
  checked_in?: boolean;
  checked_in_at?: string | null;
  roomId?: string;
}


export interface PlacedObj {
  id: string;
  kind: "tree" | "building" | "stage" | "parking" | "fence" | "rect" | "text"
      | "road" | "walkway" | "table6" | "table8" | "tableRound" | "chair"
      | "pavilion" | "tent" | "ticket_booth" | "info_booth" | "food_truck"
      | "restroom" | "atm" | "trash" | "bench" | "picnic_table"
      | "electrical" | "generator" | "water_hookup" | "sewer"
      | "oak_tree" | "pine_tree" | "shrub" | "flower_bed"
      | "cocktail_table" | "service_road" | "emergency_lane"
      // Furniture (non-rentable)
      | "furn_table4" | "furn_banquet" | "furn_folding_chair" | "furn_banquet_chair"
      | "furn_ceremony_chair" | "furn_bar_stool" | "furn_display_table" | "furn_display_rack"
      | "furn_display_shelf" | "furn_podium" | "furn_couch"
      | "door" | "double_door" | "ramp" | "hallway" | "area";
  x: number; y: number; w: number; h: number; label?: string;
  rotation?: number;
  locked?: boolean;
  notes?: string;
  tags?: string[];
  groupId?: string;
  roomId?: string;
  /** Furniture flag — drives inspector variant. Rental Options are Booths, not PlacedObj. */
  furniture?: boolean;
}


// ΓöÇΓöÇΓöÇ Constants ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
const STATUS_COLORS: Record<BoothStatus, { fill: string; stroke: string; label: string }> = {
  available:   { fill: "#E7F0E4", stroke: "#5E8A62", label: "Available" },
  reserved:    { fill: "#F6E6E4", stroke: "#B56B6B", label: "Reserved" },
  paid:        { fill: "#DCEBDD", stroke: "#3F6B48", label: "Paid" },
  pending:     { fill: "#F8EED9", stroke: "#B8863A", label: "Pending" },
  sponsor:     { fill: "#EFE4F2", stroke: "#8A5A8E", label: "Sponsor" },
  unavailable: { fill: "#E8E4DE", stroke: "#8A847C", label: "Unavailable" },
};

const LAYER_DEFS: Array<{ id: string; name: string; color: string; kinds?: string[] }> = [
  { id: "background", name: "Background", color: "#C4B8A5" },
  { id: "rentable", name: "Rentable spaces", color: "#B56B6B" },
  { id: "structures", name: "Structures", color: "#8A7A68", kinds: ["building", "stage", "pavilion", "tent", "ticket_booth", "info_booth"] },
  { id: "roads", name: "Roads & walkways", color: "#5C5852", kinds: ["road", "service_road", "walkway", "emergency_lane", "parking", "fence"] },
  { id: "landscape", name: "Landscape", color: "#5E8A62", kinds: ["tree", "oak_tree", "pine_tree", "shrub", "flower_bed"] },
  { id: "utilities", name: "Utilities", color: "#C4A035", kinds: ["electrical", "generator", "water_hookup", "sewer"] },
  { id: "amenities", name: "Amenities", color: "#6A8A9A", kinds: ["restroom", "atm", "trash", "food_truck"] },
  { id: "features", name: "Building features", color: "#8A6A58", kinds: ["door", "double_door", "ramp", "hallway", "area"] },
  { id: "furniture", name: "Furniture", color: "#A67C52", kinds: ["table6", "table8", "tableRound", "chair", "cocktail_table", "bench", "picnic_table", "furn_table4", "furn_banquet", "furn_folding_chair", "furn_banquet_chair", "furn_ceremony_chair", "furn_bar_stool", "furn_display_table", "furn_display_rack", "furn_display_shelf", "furn_podium", "furn_couch"] },
  { id: "other", name: "Other", color: "#8A847C" },
];

function layerIdForPlaced(kind: string): string {
  for (const layer of LAYER_DEFS) {
    if (layer.kinds?.includes(kind)) return layer.id;
  }
  return "other";
}

function rectsTouch(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, pad = 8) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}

const CANOPY_COLORS: Record<string, { top: string; mid: string }> = {
  "Produce":  { top: "#1B6B1B", mid: "#256325" },
  "Food":     { top: "#B84000", mid: "#C84C10" },
  "Crafts":   { top: "#1040A0", mid: "#1A52B8" },
  "Art":      { top: "#6A1090", mid: "#7A20A0" },
  "Jewelry":  { top: "#8A6000", mid: "#9A7010" },
  "Beauty":   { top: "#A01860", mid: "#B02870" },
  "Textiles": { top: "#0A6868", mid: "#187878" },
  "Plants":   { top: "#1A7830", mid: "#288840" },
  "Home":     { top: "#4A2890", mid: "#5A38A0" },
  "Sponsor":  { top: "#8B0000", mid: "#A01010" },
};
const DEFAULT_CANOPY = { top: "#3A4A5A", mid: "#4A5A6A" };
const DEFAULT_WORLD_W = 1110, DEFAULT_WORLD_H = 560;
const GRID_SIZE = 12;

// ΓöÇΓöÇΓöÇ Rental Options registry (extensible: add a variant ΓåÆ renderer picks it up) ΓöÇ
// px scale roughly ~7 px per foot to match the existing 10├ù10 booth footprint.
const RENTAL_VARIANTS: Record<RentalVariant, {
  label: string; libraryLabel: string; w: number; h: number;
  sizeLabel: string; defaultPrice: number;
}> = {
  standard_booth:   { label:"Standard Booth",   libraryLabel:"Standard Booth",   w: 70,  h: 70, sizeLabel:"10ft x 10ft",     defaultPrice: 150 },
  table_6ft:        { label:"6 Foot Table",     libraryLabel:"6 Foot Table",     w: 42,  h: 18, sizeLabel:"6ft x 2.5ft",     defaultPrice: 60  },
  table_8ft:        { label:"8 Foot Table",     libraryLabel:"8 Foot Table",     w: 56,  h: 18, sizeLabel:"8ft x 2.5ft",     defaultPrice: 80  },
  round_table:      { label:"Round Table",      libraryLabel:"Round Table",      w: 35,  h: 35, sizeLabel:'60" diameter',  defaultPrice: 75  },
  food_truck_space: { label:"Food Truck Space", libraryLabel:"Food Truck Space", w: 210, h: 84, sizeLabel:"30ft x 12ft",     defaultPrice: 400 },
};
const RENTAL_TOOL_BY_VARIANT: Record<RentalVariant, Tool> = {
  standard_booth: "rental_standard", table_6ft: "rental_table6", table_8ft: "rental_table8",
  round_table: "rental_round", food_truck_space: "rental_foodtruck",
};
const RENTAL_VARIANT_BY_TOOL: Partial<Record<Tool, RentalVariant>> = {
  rental_standard: "standard_booth", rental_table6: "table_6ft", rental_table8: "table_8ft",
  rental_round: "round_table", rental_foodtruck: "food_truck_space",
};

// ΓöÇΓöÇΓöÇ Booth factory (used when the user adds new booths on the canvas) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function makeBooth(id: string, row: string, col: number, x: number, y: number, w: number, h: number, status: BoothStatus, opts: Partial<Booth> = {}): Booth {
  const variant = opts.variant ?? "standard_booth";
  const spec = RENTAL_VARIANTS[variant];
  return { id, row, col, x, y, w, h, status, price: spec.defaultPrice, electric: false, water: false, corner: false, premium: false, size: spec.sizeLabel, variant, ...opts };
}



const LEFT_TOOLS: { id: Tool; icon: React.ElementType; label: string; shortcut?: string }[] = [
  { id:"select",   icon:MousePointer2, label:"Select",      shortcut:"V" },
  { id:"pan",      icon:Hand,          label:"Pan",         shortcut:"H" },
  { id:"rect",     icon:Square,        label:"Rectangle",   shortcut:"R" },
  { id:"polygon",  icon:Pentagon,      label:"Polygon" },
  { id:"line",     icon:Minus,         label:"Line",        shortcut:"L" },
  { id:"text",     icon:Type,          label:"Text",        shortcut:"T" },
  { id:"booth",    icon:LayoutGrid,    label:"Booth",       shortcut:"B" },
  { id:"road",     icon:Route,         label:"Road" },
  { id:"walkway",  icon:Footprints,    label:"Walkway" },
  { id:"fence",    icon:Fence,         label:"Fence" },
  { id:"building", icon:Building2,     label:"Building" },
  { id:"parking",  icon:ParkingCircle, label:"Parking" },
  { id:"stage",    icon:Mic2,          label:"Stage" },
  { id:"tree",     icon:TreePine,      label:"Tree" },
  { id:"table6",   icon:RectangleHorizontal, label:"6ft Table" },
  { id:"table8",   icon:RectangleHorizontal, label:"8ft Table" },
  { id:"tableRound", icon:CircleIcon,  label:"Round Table" },
  { id:"chair",    icon:Armchair,      label:"Chair" },
  { id:"measure",  icon:Ruler,         label:"Measure",     shortcut:"M" },
  { id:"ai",       icon:Wand2,         label:"AI Import" },
  { id:"image",    icon:ImagePlus,     label:"Image" },
];
const LEFT_TABS = [
  { id:"objects",      icon:Package,       label:"Objects" },
  { id:"layers",       icon:Layers3,       label:"Layers" },
  { id:"assets",       icon:FolderOpen,    label:"Assets" },
  { id:"templates",    icon:BookTemplate,  label:"Templates" },
  { id:"vendors",      icon:Users,         label:"Vendors" },
  { id:"ai",           icon:Sparkles,      label:"AI" },
  { id:"comments",     icon:MessageSquare, label:"Comments" },
];
const OBJ_CATEGORIES = [
  { label:"Rental Options", items:["Standard Booth","6 Foot Rental Table","8 Foot Rental Table","Round Rental Table","Food Truck Space"] },
  { label:"Structures", items:["Building","Stage","Pavilion","Tent","Ticket Booth","Info Booth"] },
  { label:"Roads",      items:["Main Road","Service Road","Walkway","Emergency Lane"] },
  { label:"Furniture",  items:[
      "4 Foot Table","6 Foot Table","8 Foot Table","Round Table","Cocktail Table","Banquet Table",
      "Folding Chair","Banquet Chair","Ceremony Chair","Bar Stool",
      "Display Table","Display Rack","Display Shelf","Podium",
      "Couch","Bench","Picnic Table",
    ] },
  { label:"Utilities",  items:["Electrical Panel","Generator","Water Hookup","Sewer Access"] },
  { label:"Landscape",  items:["Oak Tree","Pine Tree","Shrub","Flower Bed"] },
  { label:"Amenities",  items:["Restroom","ATM","Trash Station"] },
  { label:"Building Features", items:["Door","Double Door","Ramp","Hallway","Non-rental Area"] },
];


// ΓöÇΓöÇΓöÇ Small deco SVGs ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function TreeSVG({ cx, cy, r = 16 }: { cx:number; cy:number; r?:number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+r*0.3} cy={cy+r*0.4} rx={r*0.85} ry={r*0.55} fill="#000" opacity="0.18"/>
      <circle cx={cx} cy={cy} r={r} fill="#1A5C10"/>
      <circle cx={cx} cy={cy} r={r*0.74} fill="#22750E"/>
      <circle cx={cx-r*0.22} cy={cy-r*0.22} r={r*0.42} fill="#2E9A1A" opacity="0.75"/>
    </g>
  );
}
function ShrubSVG({ cx, cy }: { cx:number; cy:number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+2} cy={cy+3} rx={10} ry={6} fill="#000" opacity="0.14"/>
      <ellipse cx={cx} cy={cy} rx={10} ry={7} fill="#1E6B14"/>
      <ellipse cx={cx-3} cy={cy-2} rx={6} ry={5} fill="#268A1A"/>
      <ellipse cx={cx+4} cy={cy-1} rx={5} ry={4} fill="#2A9620"/>
    </g>
  );
}
function BuildingSVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label:string }) {
  const cols = Math.max(2, Math.floor((w - 12) / 14));
  const rows = Math.max(1, Math.floor((h - 18) / 12));
  return (
    <g pointerEvents="none">
      <rect x={x+3} y={y+4} width={w} height={h} fill="#3A3228" opacity="0.16" rx="3"/>
      <rect x={x} y={y} width={w} height={h} fill="#E7DFD2" stroke="#8A7A68" strokeWidth="1.2" rx="3"/>
      <rect x={x} y={y} width={w} height={Math.max(8, h*0.18)} fill="#C4B09A" rx="3"/>
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => (
          <rect key={`${r}-${c}`} x={x + 8 + c * 14} y={y + h * 0.28 + r * 12} width="8" height="7" rx="0.8" fill="#8AA0AE" opacity="0.85"/>
        )),
      )}
      <rect x={x + w/2 - 6} y={y + h - 12} width="12" height="12" fill="#8A6240" rx="1"/>
      <text x={x+w/2} y={y+h*0.2} textAnchor="middle" fill="#4A4040" fontSize="7" fontWeight="700" fontFamily="Inter,sans-serif">{label}</text>
    </g>
  );
}
function ParkingLot({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label:string }) {
  const spaceW = 16;
  const num = Math.floor((w-6)/spaceW);
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} fill="#3A3A40" stroke="#4A4A52" strokeWidth="1" rx="2"/>
      {Array.from({length:num+1}).map((_,i)=>(
        <line key={i} x1={x+3+i*spaceW} y1={y+4} x2={x+3+i*spaceW} y2={y+h-4} stroke="#606070" strokeWidth="0.8"/>
      ))}
      <text x={x+w/2} y={y+h/2+3} textAnchor="middle" fill="#7A7A8A" fontSize="8" fontWeight="600" fontFamily="Inter,sans-serif" letterSpacing="1">{label}</text>
    </g>
  );
}
function StageSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const backH = Math.round(h*0.25);
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={backH} fill="#1A0E2E" stroke="#3B1D72" strokeWidth="1" rx="3"/>
      <rect x={x} y={y+backH} width={w} height={h-backH} fill="#3B2208" stroke="#4A2E10" strokeWidth="1"/>
      <text x={x+w/2} y={y+h*0.6} textAnchor="middle" fill="#92400E" fontSize="10" fontWeight="800" letterSpacing="4" fontFamily="Inter,sans-serif" opacity="0.7">STAGE</text>
    </g>
  );
}

// ΓöÇΓöÇΓöÇ Roads / Walkways ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function RoadSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const horizontal = w >= h;
  const cx = x + w/2, cy = y + h/2;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} fill="#1F1F22" stroke="#0A0A0C" strokeWidth="0.8" rx="1.5"/>
      <rect x={x} y={y} width={w} height={Math.max(1, h*0.15)} fill="#ffffff08"/>
      {horizontal ? (
        <line x1={x+4} y1={cy} x2={x+w-4} y2={cy} stroke="#F5D046" strokeWidth={Math.max(1, h*0.06)} strokeDasharray={`${Math.max(8, w*0.06)} ${Math.max(6, w*0.05)}`} opacity="0.95"/>
      ) : (
        <line x1={cx} y1={y+4} x2={cx} y2={y+h-4} stroke="#F5D046" strokeWidth={Math.max(1, w*0.06)} strokeDasharray={`${Math.max(8, h*0.06)} ${Math.max(6, h*0.05)}`} opacity="0.95"/>
      )}
    </g>
  );
}
function WalkwaySVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const horizontal = w >= h;
  const step = 14;
  const paverId = `paver-${Math.round(x)}-${Math.round(y)}`;
  return (
    <g pointerEvents="none">
      <defs>
        <pattern id={paverId} width={step} height={step} patternUnits="userSpaceOnUse">
          <rect width={step} height={step} fill="#C8B98F"/>
          <path d={`M0 0 H${step} M0 ${step} H${step} M0 0 V${step} M${step} 0 V${step}`} stroke="#A99968" strokeWidth="0.6" opacity="0.6"/>
        </pattern>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${paverId})`} stroke="#8A7A55" strokeWidth="0.8" rx="1.5"/>
      {/* subtle center scuff line */}
      {horizontal
        ? <line x1={x+4} y1={y+h/2} x2={x+w-4} y2={y+h/2} stroke="#8A7A55" strokeWidth="0.4" opacity="0.35"/>
        : <line x1={x+w/2} y1={y+4} x2={x+w/2} y2={y+h-4} stroke="#8A7A55" strokeWidth="0.4" opacity="0.35"/>}
    </g>
  );
}

// ΓöÇΓöÇΓöÇ Tables & Chairs ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function RectTableSVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label?:string }) {
  // Rectangular banquet table with wood top and darker legs
  const legT = Math.max(2, Math.min(w, h) * 0.06);
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.22" rx="2"/>
      <rect x={x} y={y} width={w} height={h} fill="#C69A6B" stroke="#7A4E28" strokeWidth="1" rx="2"/>
      <rect x={x+2} y={y+2} width={w-4} height={h-4} fill="none" stroke="#A87A48" strokeWidth="0.6" rx="1.5" opacity="0.7"/>
      <line x1={x+w*0.5} y1={y+2} x2={x+w*0.5} y2={y+h-2} stroke="#8A5A30" strokeWidth="0.5" opacity="0.5"/>
      {/* legs (corners) */}
      <rect x={x} y={y} width={legT} height={legT} fill="#5A3A1E"/>
      <rect x={x+w-legT} y={y} width={legT} height={legT} fill="#5A3A1E"/>
      <rect x={x} y={y+h-legT} width={legT} height={legT} fill="#5A3A1E"/>
      <rect x={x+w-legT} y={y+h-legT} width={legT} height={legT} fill="#5A3A1E"/>
      {label && <text x={x+w/2} y={y+h/2+2.5} textAnchor="middle" fill="#3B2210" fontSize={Math.min(9, h*0.35)} fontWeight="700" fontFamily="Inter,sans-serif" opacity="0.75">{label}</text>}
    </g>
  );
}
function RoundTableSVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label?:string }) {
  const cx = x+w/2, cy = y+h/2, r = Math.min(w,h)/2;
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+1.5} cy={cy+2} rx={r} ry={r*0.98} fill="#000" opacity="0.22"/>
      <circle cx={cx} cy={cy} r={r} fill="#C69A6B" stroke="#7A4E28" strokeWidth="1"/>
      <circle cx={cx} cy={cy} r={r*0.82} fill="none" stroke="#A87A48" strokeWidth="0.6" opacity="0.7"/>
      <circle cx={cx} cy={cy} r={r*0.14} fill="#5A3A1E" opacity="0.6"/>
      {label && <text x={cx} y={cy+2.5} textAnchor="middle" fill="#3B2210" fontSize={Math.min(9, r*0.55)} fontWeight="700" fontFamily="Inter,sans-serif" opacity="0.75">{label}</text>}
    </g>
  );
}
function ChairSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  // Small chair from above: seat + back bar
  const backH = Math.max(1.5, h*0.22);
  return (
    <g pointerEvents="none">
      <rect x={x+1} y={y+1} width={w} height={h} fill="#000" opacity="0.2" rx="1.5"/>
      <rect x={x} y={y+backH} width={w} height={h-backH} fill="#5A6B7A" stroke="#2E3944" strokeWidth="0.6" rx="1.5"/>
      <rect x={x} y={y} width={w} height={backH} fill="#3E4A56" stroke="#1E2632" strokeWidth="0.5" rx="1"/>
    </g>
  );
}

// ΓöÇΓöÇΓöÇ Extended library glyphs (all unique) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function PavilionSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const roofH = Math.max(6, h*0.32);
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.2" rx="3"/>
      <path d={`M${x} ${y+roofH} L${x+w/2} ${y} L${x+w} ${y+roofH} Z`} fill="#8B2A2A" stroke="#5A1717" strokeWidth="1"/>
      <rect x={x} y={y+roofH} width={w} height={h-roofH} fill="#F1E6D3" stroke="#8A7A55" strokeWidth="1"/>
      {[0.2,0.5,0.8].map((f,i)=><rect key={i} x={x+w*f-1.5} y={y+roofH} width="3" height={h-roofH} fill="#7A5A3A"/>)}
      <text x={x+w/2} y={y+roofH+ (h-roofH)/2 +3} textAnchor="middle" fill="#6B4A2A" fontSize="7" fontWeight="700" fontFamily="Inter,sans-serif" letterSpacing="1">PAVILION</text>
    </g>
  );
}
function TentSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const cx = x + w/2;
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+2} cy={y+h+1} rx={w/2} ry="3" fill="#000" opacity="0.2"/>
      <path d={`M${x} ${y+h} L${cx} ${y} L${x+w} ${y+h} Z`} fill="#E7E2D6" stroke="#8A7A55" strokeWidth="1"/>
      <line x1={cx} y1={y} x2={cx} y2={y+h} stroke="#8A7A55" strokeWidth="0.6" opacity="0.6"/>
      <path d={`M${x+w*0.35} ${y+h} L${cx} ${y+h*0.55} L${x+w*0.65} ${y+h}`} fill="#B8AE95" stroke="#8A7A55" strokeWidth="0.6"/>
    </g>
  );
}
function TicketBoothSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.2" rx="2"/>
      <rect x={x} y={y} width={w} height={h} fill="#F3C74B" stroke="#8A6510" strokeWidth="1" rx="2"/>
      <rect x={x} y={y} width={w} height={Math.max(6,h*0.22)} fill="#8A1A1A"/>
      <rect x={x+w*0.15} y={y+h*0.4} width={w*0.7} height={h*0.28} fill="#1F1F22" rx="1"/>
      <text x={x+w/2} y={y+h*0.6} textAnchor="middle" fill="#F3C74B" fontSize={Math.min(8, h*0.28)} fontWeight="800" fontFamily="Inter,sans-serif">TICKETS</text>
      <circle cx={x+w*0.5} cy={y+h*0.82} r={Math.min(3, h*0.09)} fill="#8A1A1A"/>
    </g>
  );
}
function InfoBoothSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.2" rx="2"/>
      <rect x={x} y={y} width={w} height={h} fill="#1E88E5" stroke="#0D47A1" strokeWidth="1" rx="2"/>
      <rect x={x+w*0.1} y={y+h*0.28} width={w*0.8} height={h*0.5} fill="#E3F2FD" rx="1"/>
      <circle cx={x+w/2} cy={y+h*0.44} r={Math.min(3.5, h*0.12)} fill="#1E88E5"/>
      <text x={x+w/2} y={y+h*0.48} textAnchor="middle" fill="#fff" fontSize={Math.min(6, h*0.2)} fontWeight="800">i</text>
      <text x={x+w/2} y={y+h*0.7} textAnchor="middle" fill="#0D47A1" fontSize={Math.min(6, h*0.18)} fontWeight="700" fontFamily="Inter,sans-serif">INFO</text>
    </g>
  );
}
function FoodTruckSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  // Side-view truck: cab + box + awning + wheels
  const cabW = w*0.28;
  const bodyX = x+cabW;
  const bodyW = w-cabW;
  const wheelR = Math.min(h*0.14, w*0.05);
  const bodyH = h*0.68;
  return (
    <g pointerEvents="none">
      <ellipse cx={x+w/2+2} cy={y+h+1} rx={w/2} ry="2" fill="#000" opacity="0.2"/>
      {/* Awning */}
      <path d={`M${bodyX} ${y+h*0.18} L${x+w} ${y+h*0.18} L${x+w-4} ${y+h*0.30} L${bodyX+4} ${y+h*0.30} Z`} fill="#D94A3C" stroke="#7A1F17" strokeWidth="0.6"/>
      {[0.15,0.35,0.55,0.75].map((f,i)=><rect key={i} x={bodyX + bodyW*f} y={y+h*0.18} width={bodyW*0.08} height={h*0.12} fill="#F4C24A"/>)}
      {/* Box body */}
      <rect x={bodyX} y={y+h*0.30} width={bodyW} height={bodyH-h*0.12} fill="#F5F0E6" stroke="#7A6A4A" strokeWidth="1" rx="2"/>
      {/* Service window */}
      <rect x={bodyX+bodyW*0.15} y={y+h*0.38} width={bodyW*0.55} height={h*0.28} fill="#1F1F22" rx="1"/>
      <text x={bodyX+bodyW*0.42} y={y+h*0.56} textAnchor="middle" fill="#F4C24A" fontSize={Math.min(7, h*0.2)} fontWeight="800" fontFamily="Inter,sans-serif">FOOD</text>
      {/* Cab */}
      <path d={`M${x} ${y+h*0.42} L${x+cabW*0.2} ${y+h*0.28} L${bodyX} ${y+h*0.28} L${bodyX} ${y+h*0.88} L${x} ${y+h*0.88} Z`} fill="#C0392B" stroke="#7A1F17" strokeWidth="1"/>
      <path d={`M${x+cabW*0.1} ${y+h*0.34} L${bodyX-2} ${y+h*0.34} L${bodyX-2} ${y+h*0.52} L${x+cabW*0.05} ${y+h*0.52} Z`} fill="#BEE1F5" stroke="#7A1F17" strokeWidth="0.6"/>
      {/* Wheels */}
      <circle cx={x+cabW*0.5} cy={y+h*0.9} r={wheelR} fill="#111"/>
      <circle cx={x+cabW*0.5} cy={y+h*0.9} r={wheelR*0.4} fill="#555"/>
      <circle cx={x+w*0.8} cy={y+h*0.9} r={wheelR} fill="#111"/>
      <circle cx={x+w*0.8} cy={y+h*0.9} r={wheelR*0.4} fill="#555"/>
    </g>
  );
}
function RestroomSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const half = w/2;
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.22" rx="2"/>
      <rect x={x} y={y} width={half} height={h} fill="#1E88E5" stroke="#0D47A1" strokeWidth="1" rx="2"/>
      <rect x={x+half} y={y} width={half} height={h} fill="#E91E63" stroke="#880E4F" strokeWidth="1" rx="2"/>
      <text x={x+half/2} y={y+h*0.62} textAnchor="middle" fill="#fff" fontSize={Math.min(10, h*0.4)} fontWeight="800">M</text>
      <text x={x+half+half/2} y={y+h*0.62} textAnchor="middle" fill="#fff" fontSize={Math.min(10, h*0.4)} fontWeight="800">W</text>
    </g>
  );
}
function AtmSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.22" rx="2"/>
      <rect x={x} y={y} width={w} height={h} fill="#37474F" stroke="#1B2A32" strokeWidth="1" rx="2"/>
      <rect x={x+w*0.15} y={y+h*0.15} width={w*0.7} height={h*0.35} fill="#0F1720" rx="1"/>
      <rect x={x+w*0.2} y={y+h*0.22} width={w*0.6} height={h*0.2} fill="#4FC3F7"/>
      <rect x={x+w*0.18} y={y+h*0.62} width={w*0.28} height={h*0.08} fill="#90A4AE"/>
      <rect x={x+w*0.55} y={y+h*0.62} width={w*0.28} height={h*0.08} fill="#90A4AE"/>
      <text x={x+w/2} y={y+h*0.9} textAnchor="middle" fill="#4FC3F7" fontSize={Math.min(7, h*0.22)} fontWeight="800" fontFamily="Inter,sans-serif">ATM</text>
    </g>
  );
}
function TrashSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={x+w/2+1} cy={y+h+1} rx={w/2} ry="2" fill="#000" opacity="0.22"/>
      <rect x={x+w*0.1} y={y+h*0.18} width={w*0.8} height={h*0.78} fill="#2E7D32" stroke="#1B4A1D" strokeWidth="1" rx="2"/>
      <rect x={x} y={y+h*0.05} width={w} height={h*0.16} fill="#1B4A1D" rx="2"/>
      <rect x={x+w*0.35} y={y-2} width={w*0.3} height="3" fill="#1B4A1D" rx="1"/>
      {[0.3,0.5,0.7].map((f,i)=><line key={i} x1={x+w*0.2} y1={y+h*f} x2={x+w*0.8} y2={y+h*f} stroke="#1B4A1D" strokeWidth="0.5" opacity="0.5"/>)}
    </g>
  );
}
function BenchSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+1} y={y+1} width={w} height={h} fill="#000" opacity="0.2" rx="1.5"/>
      <rect x={x} y={y+h*0.25} width={w} height={h*0.5} fill="#8B5A2B" stroke="#4A2E10" strokeWidth="0.8" rx="1"/>
      <rect x={x} y={y+h*0.25} width={w} height="1.2" fill="#6A3E1A"/>
      <rect x={x+w*0.05} y={y+h*0.75} width={w*0.06} height={h*0.22} fill="#3A2410"/>
      <rect x={x+w*0.89} y={y+h*0.75} width={w*0.06} height={h*0.22} fill="#3A2410"/>
    </g>
  );
}
function PicnicTableSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const benchH = h*0.18;
  return (
    <g pointerEvents="none">
      <rect x={x+1} y={y+1} width={w} height={h} fill="#000" opacity="0.2" rx="1.5"/>
      <rect x={x} y={y} width={w} height={benchH} fill="#8B5A2B" stroke="#4A2E10" strokeWidth="0.6" rx="1"/>
      <rect x={x} y={y+h-benchH} width={w} height={benchH} fill="#8B5A2B" stroke="#4A2E10" strokeWidth="0.6" rx="1"/>
      <rect x={x} y={y+benchH+2} width={w} height={h-benchH*2-4} fill="#A87A48" stroke="#4A2E10" strokeWidth="0.8" rx="1"/>
      {[0.25,0.5,0.75].map((f,i)=><line key={i} x1={x} y1={y+benchH+2+(h-benchH*2-4)*f} x2={x+w} y2={y+benchH+2+(h-benchH*2-4)*f} stroke="#7A4E28" strokeWidth="0.4"/>)}
    </g>
  );
}
function ElectricalSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+1} y={y+1} width={w} height={h} fill="#000" opacity="0.2" rx="1.5"/>
      <rect x={x} y={y} width={w} height={h} fill="#FDD835" stroke="#8A6510" strokeWidth="1" rx="1.5"/>
      <path d={`M${x+w*0.55} ${y+h*0.15} L${x+w*0.30} ${y+h*0.55} L${x+w*0.5} ${y+h*0.55} L${x+w*0.40} ${y+h*0.9} L${x+w*0.72} ${y+h*0.45} L${x+w*0.52} ${y+h*0.45} Z`} fill="#1F1F22"/>
    </g>
  );
}
function GeneratorSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+2} y={y+2} width={w} height={h} fill="#000" opacity="0.22" rx="2"/>
      <rect x={x} y={y} width={w} height={h} fill="#455A64" stroke="#1B2A32" strokeWidth="1" rx="2"/>
      <rect x={x+w*0.08} y={y+h*0.15} width={w*0.84} height={h*0.4} fill="#263238" rx="1"/>
      {[0.2,0.35,0.5,0.65,0.8].map((f,i)=><line key={i} x1={x+w*f} y1={y+h*0.2} x2={x+w*f} y2={y+h*0.5} stroke="#0F1720" strokeWidth="1"/>)}
      <circle cx={x+w*0.25} cy={y+h*0.75} r={Math.min(3, h*0.1)} fill="#F44336"/>
      <rect x={x+w*0.45} y={y+h*0.7} width={w*0.35} height={h*0.15} fill="#0F1720"/>
      <text x={x+w/2} y={y+h*0.98} textAnchor="middle" fill="#B0BEC5" fontSize={Math.min(5, h*0.15)} fontWeight="700" fontFamily="Inter,sans-serif">GEN</text>
    </g>
  );
}
function WaterHookupSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const cx = x+w/2, cy = y+h/2, r = Math.min(w,h)/2;
  return (
    <g pointerEvents="none">
      <circle cx={cx+1} cy={cy+1.5} r={r} fill="#000" opacity="0.22"/>
      <circle cx={cx} cy={cy} r={r} fill="#0288D1" stroke="#01579B" strokeWidth="1"/>
      <path d={`M${cx} ${cy-r*0.55} Q${cx+r*0.55} ${cy} ${cx} ${cy+r*0.5} Q${cx-r*0.55} ${cy} ${cx} ${cy-r*0.55} Z`} fill="#BAE6FD"/>
      <text x={cx} y={cy+r*0.85} textAnchor="middle" fill="#fff" fontSize={Math.min(5, r*0.5)} fontWeight="800" fontFamily="Inter,sans-serif">H2O</text>
    </g>
  );
}
function SewerSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const cx = x+w/2, cy = y+h/2, r = Math.min(w,h)/2;
  return (
    <g pointerEvents="none">
      <circle cx={cx+1} cy={cy+1.5} r={r} fill="#000" opacity="0.22"/>
      <circle cx={cx} cy={cy} r={r} fill="#5D4037" stroke="#2E1A0E" strokeWidth="1"/>
      <circle cx={cx} cy={cy} r={r*0.75} fill="none" stroke="#2E1A0E" strokeWidth="0.6"/>
      {Array.from({length:8}).map((_,i)=>{
        const a = (i/8)*Math.PI*2;
        return <line key={i} x1={cx+Math.cos(a)*r*0.35} y1={cy+Math.sin(a)*r*0.35} x2={cx+Math.cos(a)*r*0.7} y2={cy+Math.sin(a)*r*0.7} stroke="#2E1A0E" strokeWidth="0.8"/>;
      })}
      <text x={cx} y={cy+2} textAnchor="middle" fill="#EFE0D4" fontSize={Math.min(4, r*0.4)} fontWeight="800" fontFamily="Inter,sans-serif">SEWER</text>
    </g>
  );
}
function OakTreeSVG({ cx, cy, r }: { cx:number; cy:number; r:number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+r*0.35} cy={cy+r*0.4} rx={r*0.95} ry={r*0.55} fill="#000" opacity="0.2"/>
      <circle cx={cx-r*0.35} cy={cy-r*0.1} r={r*0.7} fill="#2E5D1B"/>
      <circle cx={cx+r*0.35} cy={cy-r*0.15} r={r*0.65} fill="#3A7020"/>
      <circle cx={cx+r*0.05} cy={cy-r*0.45} r={r*0.55} fill="#48892A"/>
      <circle cx={cx-r*0.1} cy={cy+r*0.25} r={r*0.5} fill="#2E5D1B"/>
    </g>
  );
}
function PineTreeSVG({ cx, cy, r }: { cx:number; cy:number; r:number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+r*0.3} cy={cy+r*0.75} rx={r*0.8} ry={r*0.22} fill="#000" opacity="0.2"/>
      <polygon points={`${cx},${cy-r} ${cx-r*0.85},${cy+r*0.1} ${cx+r*0.85},${cy+r*0.1}`} fill="#1E4A14"/>
      <polygon points={`${cx},${cy-r*0.55} ${cx-r*0.7},${cy+r*0.45} ${cx+r*0.7},${cy+r*0.45}`} fill="#276218"/>
      <polygon points={`${cx},${cy-r*0.1} ${cx-r*0.55},${cy+r*0.75} ${cx+r*0.55},${cy+r*0.75}`} fill="#307A1E"/>
      <rect x={cx-r*0.12} y={cy+r*0.7} width={r*0.24} height={r*0.28} fill="#5A3A1E"/>
    </g>
  );
}
function FlowerBedSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  return (
    <g pointerEvents="none">
      <rect x={x+1} y={y+1} width={w} height={h} fill="#000" opacity="0.2" rx={Math.min(w,h)*0.3}/>
      <rect x={x} y={y} width={w} height={h} fill="#6B3A1A" stroke="#3E2010" strokeWidth="0.8" rx={Math.min(w,h)*0.3}/>
      {Array.from({length: Math.max(3, Math.floor(w*h/300))}).map((_,i)=>{
        const fx = x + 4 + (i * 11) % Math.max(1, w-8);
        const fy = y + 4 + Math.floor((i*11)/Math.max(1, w-8))*10 % Math.max(1, h-8);
        const col = ["#E91E63","#F4C24A","#FFF","#8E24AA","#F06292"][i%5];
        return <g key={i}>
          <circle cx={fx} cy={fy} r="2.2" fill={col}/>
          <circle cx={fx} cy={fy} r="0.9" fill="#F4C24A"/>
        </g>;
      })}
    </g>
  );
}
function CocktailTableSVG({ x, y, w, h }: { x:number; y:number; w:number; h:number }) {
  const cx = x+w/2, cy = y+h/2, r = Math.min(w,h)/2;
  return (
    <g pointerEvents="none">
      <ellipse cx={cx+1.5} cy={cy+2} rx={r} ry={r*0.9} fill="#000" opacity="0.22"/>
      <circle cx={cx} cy={cy} r={r} fill="#1F1F22" stroke="#0A0A0C" strokeWidth="1"/>
      <circle cx={cx} cy={cy} r={r*0.55} fill="#F5F1E6" stroke="#A89A70" strokeWidth="0.6"/>
      <circle cx={cx} cy={cy} r={r*0.12} fill="#1F1F22"/>
      <text x={cx} y={cy+r*0.85} textAnchor="middle" fill="#F5F1E6" fontSize={Math.min(4.5, r*0.4)} fontWeight="700" fontFamily="Inter,sans-serif">HI-TOP</text>
    </g>
  );
}



// ΓöÇΓöÇΓöÇ Rentable Space SVG (interactive) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
// Every rental variant renders through this component so status color, selection,
// utilities, price, and vendor labels stay consistent across booth/table/food-truck.
function BoothShape({
  booth, isSel, isPrimary, isDragging, onPointerDownBody, onPointerDownHandle,
}: {
  booth: Booth; isSel: boolean; isPrimary: boolean; isDragging?: boolean;
  onPointerDownBody: (e: React.PointerEvent, id: string) => void;
  onPointerDownHandle: (e: React.PointerEvent, id: string, handle: string) => void;
}) {
  const { x, y, w, h, id, vendor, category, status, electric, water, premium } = booth;
  const variant: RentalVariant = booth.variant ?? "standard_booth";
  const sc = STATUS_COLORS[status];
  const cp = CANOPY_COLORS[category ?? ""] ?? DEFAULT_CANOPY;
  const cx = x + w/2, cy = y + h/2;
  const round = variant === "round_table";
  const strokeColor = isSel ? "#3B82F6" : sc.stroke;
  const strokeW = isSel ? 2.8 : 2;
  const idLabel = vendor && vendor.length ? (vendor.length>16?vendor.slice(0,15)+"...":vendor) : id;
  const floor = status === "unavailable" ? "#D9D3CB" : "#F7F1E6";

  const frame = round ? (
    <ellipse cx={cx} cy={cy} rx={w/2} ry={h/2}
      fill={floor}
      stroke={strokeColor} strokeWidth={strokeW}
      onPointerDown={(e)=>onPointerDownBody(e, id)}/>
  ) : (
    <rect x={x} y={y} width={w} height={h} rx="4"
      fill={floor}
      stroke={strokeColor} strokeWidth={strokeW}
      onPointerDown={(e)=>onPointerDownBody(e, id)}/>
  );

  let glyph: React.ReactNode = null;
  if (variant === "standard_booth") {
    const cH = Math.max(12, Math.round(h * 0.34));
    const scallops = Math.max(3, Math.round(w / 12));
    glyph = (
      <g pointerEvents="none">
        <defs>
          <linearGradient id={`c-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={cp.top}/>
            <stop offset="100%" stopColor={cp.mid}/>
          </linearGradient>
        </defs>
        <rect x={x+3} y={y+cH} width={w-6} height={h-cH-4} fill="#EFE6D6" rx="1"/>
        <rect x={x+w*0.18} y={y+h*0.58} width={w*0.64} height={Math.max(5, h*0.16)} rx="1" fill="#C4A07A" stroke="#8A6240" strokeWidth="0.6"/>
        <rect x={x} y={y} width={w} height={cH} fill={`url(#c-${id})`} rx="4"/>
        {Array.from({ length: scallops }).map((_, i) => {
          const sx = x + ((i + 0.5) * w) / scallops;
          return <ellipse key={i} cx={sx} cy={y + cH} rx={w / scallops / 2} ry={Math.max(2.2, h * 0.045)} fill={cp.mid} />;
        })}
        <rect x={x} y={y} width={w} height={3} fill="#000" opacity="0.12" rx="4"/>
        <text x={cx} y={y+cH*0.62} textAnchor="middle" fill="white"
          fontSize={Math.min(10, cH*0.62)} fontWeight="700" fontFamily="Inter,sans-serif"
          style={{filter:"drop-shadow(0 1px 1px rgba(0,0,0,0.55))"}}>{id}</text>
      </g>
    );
  } else if (variant === "table_6ft" || variant === "table_8ft") {
    const label = variant === "table_6ft" ? "6ft" : "8ft";
    glyph = (
      <g pointerEvents="none">
        <rect x={x+4} y={y+3} width={w-8} height={h-6} rx="2"
          fill="#D7B48A" stroke="#8A6240" strokeWidth="0.8"/>
        <rect x={x+6} y={y+5} width={w-12} height={h-10} rx="1" fill="#E7C9A4" opacity="0.7"/>
        <line x1={x+w*0.5} y1={y+5} x2={x+w*0.5} y2={y+h-5} stroke="#8A5A30" strokeWidth="0.5" opacity="0.45"/>
        <text x={cx} y={cy+2.5} textAnchor="middle" fill="#3B2210"
          fontSize={Math.min(9, h*0.45)} fontWeight="700" fontFamily="Inter,sans-serif">{id || label}</text>
      </g>
    );
  } else if (variant === "round_table") {
    const r = Math.min(w,h)/2;
    glyph = (
      <g pointerEvents="none">
        <circle cx={cx} cy={cy} r={r*0.78} fill="#D7B48A" stroke="#8A6240" strokeWidth="0.8"/>
        <circle cx={cx} cy={cy} r={r*0.58} fill="#E7C9A4" opacity="0.65"/>
        <circle cx={cx} cy={cy} r={r*0.12} fill="#5A3A1E" opacity="0.55"/>
        <text x={cx} y={cy+2.5} textAnchor="middle" fill="#3B2210"
          fontSize={Math.min(8, r*0.42)} fontWeight="700" fontFamily="Inter,sans-serif">{id}</text>
      </g>
    );
  } else if (variant === "food_truck_space") {
    glyph = (
      <g pointerEvents="none">
        <rect x={x+4} y={y+4} width={w-8} height={h-8} rx="3" fill="#E8E0D2" stroke="#8A847C" strokeWidth="0.8" strokeDasharray="5 3"/>
        <rect x={x+w*0.16} y={y+h*0.30} width={w*0.68} height={h*0.38} rx="2" fill="#F4EFE4" stroke="#8A6240" strokeWidth="1"/>
        <rect x={x+w*0.16} y={y+h*0.30} width={w*0.18} height={h*0.38} fill="#B85A4A" rx="2"/>
        <rect x={x+w*0.40} y={y+h*0.36} width={w*0.34} height={h*0.16} fill="#2C3338" rx="1"/>
        <circle cx={x+w*0.30} cy={y+h*0.72} r={Math.min(4, h*0.08)} fill="#2A2A2A"/>
        <circle cx={x+w*0.70} cy={y+h*0.72} r={Math.min(4, h*0.08)} fill="#2A2A2A"/>
        <text x={cx} y={y+h*0.22} textAnchor="middle" fill="#5C5348"
          fontSize={Math.min(9, h*0.16)} fontWeight="800" fontFamily="Inter,sans-serif" letterSpacing="1">TRUCK</text>
      </g>
    );
  }

  // Label + footer bar (id/vendor + price) ΓÇö placed just outside the frame so it never occludes tiny variants.
  const footerY = y + h + 8;
  const rot = booth.rotation ?? 0;
  return (
    <g
      style={{cursor: isSel ? "move" : "pointer"}}
      transform={`${rot ? `rotate(${rot} ${cx} ${cy})` : ""}${isDragging ? ` translate(0 -4)` : ""}`.trim() || undefined}
      opacity={isDragging ? 0.92 : 1}
    >
      {!round && <rect x={x+2.5} y={y+(isDragging ? 8 : 3)} width={w} height={h} fill="#3A3228" opacity={isDragging ? 0.28 : 0.16} rx="4" pointerEvents="none"/>}
      {frame}
      {glyph}
      {!round && <rect x={x} y={y} width={w} height={h} rx="4" fill={sc.stroke} opacity={status === "available" ? 0.04 : 0.12} pointerEvents="none"/>}
      {premium && !round && <polygon points={`${x+w-14},${y} ${x+w},${y} ${x+w},${y+14}`} fill="#C4A035" opacity="0.95" pointerEvents="none"/>}
      {booth.checked_in && (
        <g pointerEvents="none">
          <circle cx={x+w-8} cy={y+8} r="6" fill="#5E8A62" stroke="#F7F1E6" strokeWidth="1"/>
          <path d={`M${x+w-11} ${y+8} l2 2 4-4`} fill="none" stroke="#fff" strokeWidth="1.3"/>
        </g>
      )}
      <rect x={x+3} y={y+3} width={Math.min(w-6, 46)} height="9" rx="2" fill={sc.stroke} opacity="0.92" pointerEvents="none"/>
      <text x={x+6} y={y+10} fill="#fff" fontSize="6.2" fontWeight="700" fontFamily="Inter,sans-serif" pointerEvents="none">{sc.label}</text>
      <text x={x} y={footerY} fill={sc.stroke} fontSize={Math.max(6.5, Math.min(9, w*0.12))} fontFamily="Inter,sans-serif" fontWeight="700" pointerEvents="none">
        {idLabel}
      </text>
      <text x={x+w} y={footerY} textAnchor="end" fill={sc.stroke} fontSize={Math.max(6.5, Math.min(9, w*0.12))} fontFamily="Inter,sans-serif" fontWeight="700" pointerEvents="none">
        ${booth.price}
      </text>
      {electric && <g transform={`translate(${x+6},${y+h-10})`} pointerEvents="none"><circle r="4.5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.8"/><text textAnchor="middle" y="1.8" fill="#92400E" fontSize="5.5" fontWeight="700">E</text></g>}
      {water && <g transform={`translate(${x+(electric?17:6)},${y+h-10})`} pointerEvents="none"><circle r="4.5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="0.8"/><text textAnchor="middle" y="1.8" fill="#0369A1" fontSize="5.5">W</text></g>}
      {isSel && isPrimary && ([
        ["nw",0,0],["n",0.5,0],["ne",1,0],["e",1,0.5],["se",1,1],["s",0.5,1],["sw",0,1],["w",0,0.5],
      ] as const).map(([hName,ox,oy])=>(
        <rect key={hName}
          x={x+ox*w-4} y={y+oy*h-4} width={8} height={8}
          fill="white" stroke="#3B82F6" strokeWidth={1.5} rx={1.5}
          style={{cursor: hName==="n"||hName==="s"?"ns-resize":hName==="e"||hName==="w"?"ew-resize":(hName==="ne"||hName==="sw")?"nesw-resize":"nwse-resize"}}
          onPointerDown={(e)=>onPointerDownHandle(e, id, hName)}
        />
      ))}
      {isSel && isPrimary && (
        <g pointerEvents="all">
          <line x1={cx} y1={y} x2={cx} y2={y-14} stroke="#3B82F6" strokeWidth={1} />
          <circle cx={cx} cy={y-18} r={5} fill="white" stroke="#3B82F6" strokeWidth={1.5}
            style={{cursor:"grab"}}
            onPointerDown={(e)=>onPointerDownHandle(e, id, "rotate")}/>
        </g>
      )}
    </g>
  );

}

// ΓöÇΓöÇΓöÇ Blank canvas chrome (non-interactive, never creates venue objects) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function CanvasChrome({ showGrid, worldW, worldH }: { showGrid: boolean; worldW: number; worldH: number }) {
  const W = worldW, H = worldH;
  const rulerSize = 24;
  return (
    <g pointerEvents="none">
      <defs>
        <pattern id="workspace-grid-minor" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
          <path d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`} fill="none" stroke="var(--color-foreground)" strokeWidth="0.35" opacity="0.12"/>
        </pattern>
        <pattern id="workspace-grid-major" width={GRID_SIZE * 5} height={GRID_SIZE * 5} patternUnits="userSpaceOnUse">
          <path d={`M ${GRID_SIZE * 5} 0 L 0 0 0 ${GRID_SIZE * 5}`} fill="none" stroke="var(--color-foreground)" strokeWidth="0.7" opacity="0.18"/>
        </pattern>
      </defs>
      <rect width={W} height={H} fill="var(--color-background)"/>
      {showGrid && (
        <>
          <rect width={W} height={H} fill="url(#workspace-grid-minor)"/>
          <rect width={W} height={H} fill="url(#workspace-grid-major)"/>
        </>
      )}
      <rect width={W} height={rulerSize} fill="var(--color-card)" opacity="0.86"/>
      <rect width={rulerSize} height={H} fill="var(--color-card)" opacity="0.86"/>
      {Array.from({ length: Math.floor(W / GRID_SIZE) + 1 }).map((_, i) => {
        const x = i * GRID_SIZE;
        const major = i % 5 === 0;
        return <line key={`rt-${i}`} x1={x} y1={rulerSize} x2={x} y2={major ? 7 : 14} stroke="var(--color-foreground)" strokeWidth={major ? 0.8 : 0.45} opacity={major ? 0.42 : 0.24}/>;
      })}
      {Array.from({ length: Math.floor(H / GRID_SIZE) + 1 }).map((_, i) => {
        const y = i * GRID_SIZE;
        const major = i % 5 === 0;
        return <line key={`rl-${i}`} x1={rulerSize} y1={y} x2={major ? 7 : 14} y2={y} stroke="var(--color-foreground)" strokeWidth={major ? 0.8 : 0.45} opacity={major ? 0.42 : 0.24}/>;
      })}
    </g>
  );
}

function fitLabel(text: string, w: number, h: number) {
  const size = Math.max(7, Math.min(11, Math.min(w / Math.max(text.length * 0.62, 1), h * 0.42)));
  return size;
}

function DoorSVG({ x, y, w, h, label, double }: { x:number; y:number; w:number; h:number; label:string; double:boolean }) {
  const horizontal = w >= h;
  const ink = "#3F3A36";
  const leaf = "#F7F1E6";
  const swing = Math.max(8, Math.min(horizontal ? h * 0.85 : w * 0.85, horizontal ? w / (double ? 2.4 : 1.6) : h / (double ? 2.4 : 1.6)));
  const labelSize = fitLabel(label, w, Math.max(10, h));
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx={2} fill="#FBF7F0" stroke="#C4B8A5" strokeWidth={0.8}/>
      {horizontal ? (
        <>
          <line x1={x+2} y1={y+3} x2={x+w-2} y2={y+3} stroke={ink} strokeWidth={1.6}/>
          {double ? (
            <>
              <line x1={x+w/2} y1={y+3} x2={x+w/2-swing} y2={y+3+swing} stroke={ink} strokeWidth={1.4}/>
              <line x1={x+w/2} y1={y+3} x2={x+w/2+swing} y2={y+3+swing} stroke={ink} strokeWidth={1.4}/>
              <path d={`M ${x+w/2-swing} ${y+3+swing} A ${swing} ${swing} 0 0 1 ${x+w/2} ${y+3}`} fill="none" stroke="#8A7A68" strokeWidth={0.9}/>
              <path d={`M ${x+w/2+swing} ${y+3+swing} A ${swing} ${swing} 0 0 0 ${x+w/2} ${y+3}`} fill="none" stroke="#8A7A68" strokeWidth={0.9}/>
            </>
          ) : (
            <>
              <line x1={x+4} y1={y+3} x2={x+4} y2={y+3+swing} stroke={ink} strokeWidth={1.4}/>
              <path d={`M ${x+4} ${y+3+swing} A ${swing} ${swing} 0 0 0 ${x+4+swing} ${y+3}`} fill={leaf} stroke="#8A7A68" strokeWidth={0.9}/>
            </>
          )}
        </>
      ) : (
        <>
          <line x1={x+3} y1={y+2} x2={x+3} y2={y+h-2} stroke={ink} strokeWidth={1.6}/>
          {double ? (
            <>
              <line x1={x+3} y1={y+h/2} x2={x+3+swing} y2={y+h/2-swing} stroke={ink} strokeWidth={1.4}/>
              <line x1={x+3} y1={y+h/2} x2={x+3+swing} y2={y+h/2+swing} stroke={ink} strokeWidth={1.4}/>
              <path d={`M ${x+3+swing} ${y+h/2-swing} A ${swing} ${swing} 0 0 0 ${x+3} ${y+h/2}`} fill="none" stroke="#8A7A68" strokeWidth={0.9}/>
              <path d={`M ${x+3+swing} ${y+h/2+swing} A ${swing} ${swing} 0 0 1 ${x+3} ${y+h/2}`} fill="none" stroke="#8A7A68" strokeWidth={0.9}/>
            </>
          ) : (
            <>
              <line x1={x+3} y1={y+4} x2={x+3+swing} y2={y+4} stroke={ink} strokeWidth={1.4}/>
              <path d={`M ${x+3+swing} ${y+4} A ${swing} ${swing} 0 0 1 ${x+3} ${y+4+swing}`} fill={leaf} stroke="#8A7A68" strokeWidth={0.9}/>
            </>
          )}
        </>
      )}
      <text x={x+w/2} y={h < 34 ? y+h-2 : y+h-4} textAnchor="middle" fill="#2C2825" fontSize={labelSize} fontWeight="700" fontFamily="Inter,sans-serif">{label}</text>
    </g>
  );
}

function RampSVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label:string }) {
  const horizontal = w >= h;
  const steps = 5;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx={2} fill="#E7E1D6" stroke="#8A7A68" strokeWidth={0.9}/>
      {horizontal ? (
        <>
          <polygon points={`${x+2},${y+h-2} ${x+w-2},${y+2} ${x+w-2},${y+h-2}`} fill="#D9CBB8"/>
          {Array.from({ length: steps }).map((_, i) => {
            const t = (i + 1) / (steps + 1);
            const sx = x + 4 + (w - 8) * t;
            return <line key={i} x1={sx} y1={y+h-3} x2={sx + 6} y2={y+4} stroke="#8A7A68" strokeWidth={0.8}/>;
          })}
          <path d={`M ${x+8} ${y+h/2} L ${x+w-10} ${y+h/2}`} stroke="#5C534C" strokeWidth={1} markerEnd="none"/>
          <polygon points={`${x+w-12},${y+h/2-3} ${x+w-6},${y+h/2} ${x+w-12},${y+h/2+3}`} fill="#5C534C"/>
        </>
      ) : (
        <>
          <polygon points={`${x+2},${y+h-2} ${x+w-2},${y+2} ${x+2},${y+2}`} fill="#D9CBB8"/>
          {Array.from({ length: steps }).map((_, i) => {
            const t = (i + 1) / (steps + 1);
            const sy = y + 4 + (h - 8) * t;
            return <line key={i} x1={x+3} y1={sy} x2={x+w-3} y2={sy - 5} stroke="#8A7A68" strokeWidth={0.8}/>;
          })}
        </>
      )}
      <text x={x+w/2} y={y+h/2+3} textAnchor="middle" fill="#2C2825" fontSize={fitLabel(label, w, h)} fontWeight="700" fontFamily="Inter,sans-serif">{label}</text>
    </g>
  );
}

function HallwaySVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label:string }) {
  const horizontal = w >= h;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx={2} fill="#F3EDE3" stroke="#8A7A68" strokeWidth={0.9}/>
      {horizontal ? (
        <>
          <line x1={x+2} y1={y+3} x2={x+w-2} y2={y+3} stroke="#5C534C" strokeWidth={1.6}/>
          <line x1={x+2} y1={y+h-3} x2={x+w-2} y2={y+h-3} stroke="#5C534C" strokeWidth={1.6}/>
          <line x1={x+6} y1={y+h/2} x2={x+w-6} y2={y+h/2} stroke="#C4B8A5" strokeWidth={1} strokeDasharray="4 3"/>
        </>
      ) : (
        <>
          <line x1={x+3} y1={y+2} x2={x+3} y2={y+h-2} stroke="#5C534C" strokeWidth={1.6}/>
          <line x1={x+w-3} y1={y+2} x2={x+w-3} y2={y+h-2} stroke="#5C534C" strokeWidth={1.6}/>
          <line x1={x+w/2} y1={y+6} x2={x+w/2} y2={y+h-6} stroke="#C4B8A5" strokeWidth={1} strokeDasharray="4 3"/>
        </>
      )}
      <text
        x={x+w/2}
        y={y+h/2+3}
        textAnchor="middle"
        fill="#2C2825"
        fontSize={fitLabel(label, horizontal ? w : h, horizontal ? h : w)}
        fontWeight="700"
        fontFamily="Inter,sans-serif"
        transform={horizontal ? undefined : `rotate(-90 ${x+w/2} ${y+h/2})`}
      >{label}</text>
    </g>
  );
}

function AreaSVG({ x, y, w, h, label }: { x:number; y:number; w:number; h:number; label:string }) {
  const words = label.split(" ");
  const twoLine = label.length > 12 && words.length > 1 && h >= 28;
  const mid = Math.ceil(words.length / 2);
  const line1 = twoLine ? words.slice(0, mid).join(" ") : label;
  const line2 = twoLine ? words.slice(mid).join(" ") : "";
  const size = fitLabel(twoLine ? line1 : label, w - 6, twoLine ? h / 2 : h);
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx={4} fill="#F6EFE4" stroke="#B56B6B" strokeWidth={1.1} strokeDasharray="3 2"/>
      <text x={x+w/2} y={twoLine ? y+h/2-2 : y+h/2+3} textAnchor="middle" fill="#2C2825" fontSize={size} fontWeight="700" fontFamily="Inter,sans-serif">{line1}</text>
      {twoLine ? (
        <text x={x+w/2} y={y+h/2+size+1} textAnchor="middle" fill="#2C2825" fontSize={size} fontWeight="700" fontFamily="Inter,sans-serif">{line2}</text>
      ) : null}
      {h >= 36 ? (
        <text x={x+w/2} y={y+h-4} textAnchor="middle" fill="#8A6A58" fontSize={6.5} fontFamily="Inter,sans-serif">Non-rental</text>
      ) : null}
    </g>
  );
}

function PlacedObjSVG({ o, isSel, isDragging, onPointerDownBody, onPointerDownHandle }: {
  o: PlacedObj; isSel: boolean; isDragging?: boolean;
  onPointerDownBody: (e: React.PointerEvent, id: string) => void;
  onPointerDownHandle: (e: React.PointerEvent, id: string, h: string) => void;
}) {
  const stroke = isSel ? "#3B82F6" : "#8A8A8A";
  const sw = isSel ? 2 : 1;
  const cx = o.x + o.w/2, cy = o.y + o.h/2;
  const rot = o.rotation ?? 0;
  return (
    <g style={{cursor: isSel?"move":"pointer"}} opacity={isDragging ? 0.92 : 1} transform={`${rot ? `rotate(${rot} ${cx} ${cy})` : ""}${isDragging ? " translate(0 -4)" : ""}`.trim() || undefined}>
      {/* Invisible hit surface ΓÇö inner glyphs use pointerEvents="none" for perf */}
      <rect
        x={o.x} y={o.y} width={Math.max(o.w, 1)} height={Math.max(o.h, 1)}
        fill="transparent"
        onPointerDown={(e)=>onPointerDownBody(e, o.id)}
      />

      {o.kind === "tree" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <TreeSVG cx={o.x+o.w/2} cy={o.y+o.h/2} r={Math.min(o.w,o.h)/2}/>
        </g>
      )}
      {o.kind === "building" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <BuildingSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "BUILDING"}/>
        </g>
      )}
      {o.kind === "stage" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <StageSVG x={o.x} y={o.y} w={o.w} h={o.h}/>
        </g>
      )}
      {o.kind === "parking" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <ParkingLot x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "PARKING"}/>
        </g>
      )}
      {o.kind === "fence" && (
        <line x1={o.x} y1={o.y+o.h/2} x2={o.x+o.w} y2={o.y+o.h/2}
          stroke="#78716C" strokeWidth={3} strokeDasharray="4 3"
          onPointerDown={(e)=>onPointerDownBody(e, o.id)}/>
      )}
      {o.kind === "rect" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="#ffffff10" stroke={stroke} strokeWidth={sw} rx={3}/>
          {o.label ? (
            <text x={o.x+o.w/2} y={o.y+o.h/2+3} textAnchor="middle" fill="#2C2825" fontSize={Math.max(8, Math.min(11, o.h*0.35))} fontFamily="Inter,sans-serif">{o.label}</text>
          ) : null}
        </g>
      )}
      {o.kind === "text" && (
        <text x={o.x} y={o.y+o.h*0.7} fill="#2C2825" fontSize={Math.max(10, o.h*0.6)} fontFamily="Inter,sans-serif"
          onPointerDown={(e)=>onPointerDownBody(e, o.id)}>{o.label ?? "Text"}</text>
      )}
      {o.kind === "door" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <DoorSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "DOOR"} double={false}/>
        </g>
      )}
      {o.kind === "double_door" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <DoorSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "DOORS"} double/>
        </g>
      )}
      {o.kind === "ramp" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <RampSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "RAMP"}/>
        </g>
      )}
      {o.kind === "hallway" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <HallwaySVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "HALL"}/>
        </g>
      )}
      {o.kind === "area" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <AreaSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "Area"}/>
        </g>
      )}
      {o.kind === "road" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <RoadSVG x={o.x} y={o.y} w={o.w} h={o.h}/>
        </g>
      )}
      {o.kind === "walkway" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <WalkwaySVG x={o.x} y={o.y} w={o.w} h={o.h}/>
        </g>
      )}
      {o.kind === "table6" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <RectTableSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "6ft"}/>
        </g>
      )}
      {o.kind === "table8" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <RectTableSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "8ft"}/>
        </g>
      )}
      {o.kind === "tableRound" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <RoundTableSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "60in"}/>
        </g>
      )}
      {o.kind === "chair" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <ChairSVG x={o.x} y={o.y} w={o.w} h={o.h}/>
        </g>
      )}
      {o.kind === "pavilion" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><PavilionSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "tent" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><TentSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "ticket_booth" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><TicketBoothSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "info_booth" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><InfoBoothSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "food_truck" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><FoodTruckSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "restroom" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><RestroomSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "atm" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><AtmSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "trash" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><TrashSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "bench" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><BenchSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "picnic_table" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><PicnicTableSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "electrical" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><ElectricalSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "generator" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><GeneratorSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "water_hookup" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><WaterHookupSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "sewer" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><SewerSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "oak_tree" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <OakTreeSVG cx={o.x+o.w/2} cy={o.y+o.h/2 - (o.label ? 4 : 0)} r={Math.min(o.w,o.h)/2 * (o.label ? 0.78 : 1)}/>
          {o.label ? (
            <text x={o.x+o.w/2} y={o.y+o.h-1} textAnchor="middle" fill="#2C2825" fontSize={8} fontWeight="700" fontFamily="Inter,sans-serif">{o.label}</text>
          ) : null}
        </g>
      )}
      {o.kind === "pine_tree" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><PineTreeSVG cx={o.x+o.w/2} cy={o.y+o.h/2} r={Math.min(o.w,o.h)/2}/></g>)}
      {o.kind === "shrub" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><ShrubSVG cx={o.x+o.w/2} cy={o.y+o.h/2}/></g>)}
      {o.kind === "flower_bed" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><FlowerBedSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "cocktail_table" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><CocktailTableSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "service_road" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><RoadSVG x={o.x} y={o.y} w={o.w} h={o.h}/></g>)}
      {o.kind === "emergency_lane" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="#8B1A1A" stroke="#4A0E0E" strokeWidth="1" rx="1.5"/>
          <text x={o.x+o.w/2} y={o.y+o.h*0.62} textAnchor="middle" fill="#FDD835" fontSize={Math.min(8, o.h*0.5)} fontWeight="800" letterSpacing="2" fontFamily="Inter,sans-serif">EMERGENCY</text>
        </g>
      )}

      {/* Furniture (non-rentable) ΓÇö reuse existing SVGs; add lightweight variants for the rest */}
      {o.kind === "furn_table4" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><RectTableSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "4ft"}/></g>)}
      {o.kind === "furn_banquet" && (<g onPointerDown={(e)=>onPointerDownBody(e, o.id)}><RectTableSVG x={o.x} y={o.y} w={o.w} h={o.h} label={o.label ?? "Banquet"}/></g>)}
      {(o.kind === "furn_folding_chair" || o.kind === "furn_banquet_chair" || o.kind === "furn_ceremony_chair" || o.kind === "furn_bar_stool") && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <ChairSVG x={o.x} y={o.y} w={o.w} h={o.h}/>
        </g>
      )}
      {(o.kind === "furn_display_table" || o.kind === "furn_display_rack" || o.kind === "furn_display_shelf") && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <rect x={o.x} y={o.y} width={o.w} height={o.h} rx="1.5" fill="#E7E2D6" stroke="#7A4E28" strokeWidth="0.8"/>
          <text x={o.x+o.w/2} y={o.y+o.h*0.65} textAnchor="middle" fill="#3B2210" fontSize={Math.min(8, o.h*0.55)} fontWeight="700" fontFamily="Inter,sans-serif">{o.label ?? "Display"}</text>
        </g>
      )}
      {o.kind === "furn_podium" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <rect x={o.x+o.w*0.15} y={o.y} width={o.w*0.7} height={o.h} rx="1.5" fill="#4B5563" stroke="#1F2937" strokeWidth="0.8"/>
          <rect x={o.x} y={o.y+o.h*0.75} width={o.w} height={o.h*0.25} rx="1" fill="#374151"/>
        </g>
      )}
      {o.kind === "furn_couch" && (
        <g onPointerDown={(e)=>onPointerDownBody(e, o.id)}>
          <rect x={o.x} y={o.y} width={o.w} height={o.h} rx="4" fill="#8B7355" stroke="#4A3A28" strokeWidth="0.8"/>
          <rect x={o.x+3} y={o.y+3} width={o.w-6} height={o.h*0.45} rx="3" fill="#A88E6F"/>
          <rect x={o.x+3} y={o.y+o.h*0.55} width={(o.w-8)/2} height={o.h*0.4} rx="2" fill="#B89A7B"/>
          <rect x={o.x+o.w/2+1} y={o.y+o.h*0.55} width={(o.w-8)/2} height={o.h*0.4} rx="2" fill="#B89A7B"/>
        </g>
      )}


      {isSel && (
        <>
          <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="none" stroke="#3B82F6" strokeWidth={1} strokeDasharray="3 3" pointerEvents="none"/>
          {(["nw","ne","se","sw"] as const).map((hn)=>{
            const map = { nw:[0,0], ne:[1,0], se:[1,1], sw:[0,1] } as const;
            const [ox,oy] = map[hn];
            return <rect key={hn} x={o.x+ox*o.w-4} y={o.y+oy*o.h-4} width={8} height={8}
              fill="white" stroke="#3B82F6" strokeWidth={1.5} rx={1.5}
              style={{cursor: (hn==="ne"||hn==="sw")?"nesw-resize":"nwse-resize"}}
              onPointerDown={(e)=>onPointerDownHandle(e, o.id, hn)}/>;
          })}
          <line x1={o.x+o.w/2} y1={o.y} x2={o.x+o.w/2} y2={o.y-14} stroke="#3B82F6" strokeWidth={1} pointerEvents="none"/>
          <circle cx={o.x+o.w/2} cy={o.y-18} r={5} fill="white" stroke="#3B82F6" strokeWidth={1.5}
            style={{cursor:"grab"}}
            onPointerDown={(e)=>onPointerDownHandle(e, o.id, "rotate")}/>
        </>
      )}
    </g>
  );
}

// ΓöÇΓöÇΓöÇ UI Fragments ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function Section({ label, children }: { label:string; children:React.ReactNode }) {
  return (
    <div className="border-b border-border px-3 py-2.5">
      <p className="text-[9px] uppercase tracking-widest text-muted-foreground mb-2" style={{fontFamily:"JetBrains Mono,monospace"}}>{label}</p>
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  );
}
function Row({ label, value, colored }: { label:string; value:string; colored?:string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-[11px] font-medium" style={{color:colored||"var(--foreground)"}}>{value}</span>
    </div>
  );
}
function Toggle({ label, icon:Icon, active, onClick }: { label:string; icon:React.ElementType; active:boolean; onClick?: ()=>void }) {
  return (
    <button className="flex items-center justify-between w-full" onClick={onClick} type="button">
      <div className="flex items-center gap-1.5">
        <Icon size={11} className={active?"text-primary":"text-muted-foreground"}/>
        <span className="text-[11px] text-muted-foreground">{label}</span>
      </div>
      <div className={`w-6 h-3.5 rounded-full transition-colors ${active?"bg-primary":"bg-muted"}`}>
        <div className={`w-2.5 h-2.5 mt-0.5 rounded-full bg-white transition-transform ${active?"translate-x-3":"translate-x-0.5"}`}/>
      </div>
    </button>
  );
}

// ΓöÇΓöÇΓöÇ Vendor section (inside Inspector) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function VendorInspectorSection({
  booth,
  booths,
  onPatch,
}: {
  booth: Booth;
  booths: Booth[];
  onPatch?: (patch: Partial<Booth>) => void;
}) {
  const ctx = useWorkspaceCtx();
  const [open, setOpen] = useState(false);
  // Vendor picker is available whenever we know the organization.
  // In Event Mode the parent wires onAssignVendor to persist an event
  // reservation; in Venue Mode we simply record a Venue Assignment on the
  // booth (persisted through the workspace save/onPatch pipeline).
  const canPick = !!ctx?.organizationId;
  const clearAssignment = () => {
    ctx?.onAssignVendor?.(booth.id, { vendor_profile_id: null, vendor_name: null });
    onPatch?.({ vendor: undefined, vendor_profile_id: null, status: "available" });
    toast.success("Vendor removed");
  };

  return (
    <>
      <div className="px-4 pb-4">
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-slate-500">Vendor</p>
        <div className="rounded-2xl border border-dashed border-red-200 bg-red-50/50 p-4">
          {booth.vendor ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Users size={22} strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-medium text-slate-700">{booth.vendor}</p>
                  <p className="mt-0.5 truncate text-sm text-slate-500">{booth.category || "Unassigned"}</p>
                </div>
              </div>
              {canPick && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setOpen(true)}
                    className="min-h-10 flex-1 rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    Change
                  </button>
                  <button
                    onClick={clearAssignment}
                    className="min-h-10 flex-1 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Users size={22} strokeWidth={1.8} />
                </div>
                <p className="text-base text-slate-700">No vendor assigned</p>
              </div>
              <button
                className="min-h-11 w-full rounded-xl border border-red-300 bg-white px-5 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canPick}
                onClick={() => {
                  if (!canPick) return;
                  setOpen(true);
                }}
              >
                Assign Vendor
              </button>
            </div>
          )}
        </div>
      </div>
      {canPick && (
        <VendorPickerDialog
          open={open}
          onOpenChange={setOpen}
          organizationId={ctx!.organizationId!}
          currentVendorName={booth.vendor ?? null}
          onSelect={(v) => {
            if (booth.status === "unavailable") {
              toast.error("This space is unavailable and cannot be booked.");
              return;
            }
            const taken = booths.find((b) => b.id !== booth.id && b.vendor_profile_id && b.vendor_profile_id === v.vendor_profile_id);
            if (taken) {
              toast.error(`${v.business_name} is already assigned to ${taken.id}.`);
              return;
            }
            if (booth.vendor_profile_id && booth.vendor_profile_id !== v.vendor_profile_id) {
              const ok = typeof window === "undefined" ? true : window.confirm(`${booth.id} is already assigned to ${booth.vendor}. Replace that vendor?`);
              if (!ok) return;
            }
            const category = v.categories[0] ?? booth.category ?? null;
            ctx?.onAssignVendor?.(booth.id, {
              vendor_profile_id: v.vendor_profile_id,
              vendor_name: v.business_name,
              category,
            });
            onPatch?.({
              vendor: v.business_name,
              vendor_profile_id: v.vendor_profile_id,
              category: category ?? undefined,
              status: booth.status === "paid" ? "paid" : "reserved",
            });
            toast.success(`Assigned ${v.business_name}`);
          }}
        />
      )}
    </>
  );
}


// ΓöÇΓöÇΓöÇ Inspector ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function PlacedInspector({
  object, onPatch, onDelete,
}: {
  object: PlacedObj;
  onPatch?: (patch: Partial<PlacedObj>) => void;
  onDelete?: () => void;
}) {
  return (
    <div key={object.id} className="overflow-y-auto px-4 pb-4 pt-2">
      <div className="rounded-[24px] border border-slate-200 bg-white p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Venue object</p>
        <h2 className="mt-1 text-xl font-semibold text-slate-950">{object.label || object.kind.replace(/_/g, " ")}</h2>
        <p className="mt-1 text-xs text-slate-500">{Math.round(object.w)} × {Math.round(object.h)} · {object.kind}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">X
            <input defaultValue={object.x} onBlur={(e)=>onPatch?.({ x: Number(e.currentTarget.value) || 0 })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
          </label>
          <label className="rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">Y
            <input defaultValue={object.y} onBlur={(e)=>onPatch?.({ y: Number(e.currentTarget.value) || 0 })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
          </label>
          <label className="rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">W
            <input defaultValue={object.w} onBlur={(e)=>onPatch?.({ w: Number(e.currentTarget.value) || 1 })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
          </label>
          <label className="rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">H
            <input defaultValue={object.h} onBlur={(e)=>onPatch?.({ h: Number(e.currentTarget.value) || 1 })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
          </label>
        </div>
        <label className="mt-3 block rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">Label
          <input defaultValue={object.label ?? ""} onBlur={(e)=>onPatch?.({ label: e.currentTarget.value })} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
        </label>
        <label className="mt-3 block rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">Notes
          <textarea defaultValue={object.notes ?? ""} onBlur={(e)=>onPatch?.({ notes: e.currentTarget.value })} rows={3} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"/>
        </label>
        {object.groupId && <p className="mt-3 text-xs text-slate-500">Grouped with matching path segments. Dragging moves the whole path.</p>}
        <button onClick={onDelete} className="mt-4 w-full rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600">Delete</button>
      </div>
    </div>
  );
}

function InspectorContent({
  booth, booths, placed, count, onPatch, onPatchPlaced, onDelete, onDuplicate,
}: {
  booth: Booth|null; booths: Booth[]; placed: PlacedObj | null; count: number;
  onPatch?: (patch: Partial<Booth>)=>void;
  onPatchPlaced?: (patch: Partial<PlacedObj>)=>void;
  onDelete?: ()=>void;
  onDuplicate?: ()=>void;
}) {
  if (!booth && placed) {
    return <PlacedInspector object={placed} onPatch={onPatchPlaced} onDelete={onDelete} />;
  }
  if (!booth) return (
    <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 text-muted-foreground p-8">
      <SlidersHorizontal size={28} strokeWidth={1.5}/>
      <p className="text-sm text-center">Select an object on the map to inspect</p>
    </div>
  );
  const c = STATUS_COLORS[booth.status];
  const boothTitle = (booth.variant && RENTAL_VARIANTS[booth.variant]?.label) || "Rentable Space";
  const boothSize = (booth.variant && RENTAL_VARIANTS[booth.variant]?.sizeLabel) || `${booth.w} x ${booth.h}`;
  const powerText = booth.electric ? "Power: 12A" : "Power: Not available";
  const vendorText = booth.vendor || "Unassigned";
  const statusButtons: BoothStatus[] = ["available", "reserved", "paid", "pending", "sponsor", "unavailable"];
  return (
    <div className="overflow-y-auto px-4 pb-4 pt-2" style={{scrollbarWidth:"none"}}>
      <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_rgba(15,23,42,0.06)] sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 sm:gap-x-3 sm:gap-y-2">
              <h2 className="text-[20px] font-semibold tracking-tight text-slate-950 sm:text-[28px]">{boothTitle}</h2>
              <span className="hidden h-7 border-l border-slate-300 sm:block" aria-hidden="true" />
              <span className="text-[20px] font-semibold tracking-tight text-slate-950 sm:text-[28px]">{booth.id}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 sm:gap-4 sm:text-sm">
              <span className="flex items-center gap-2">
                <Ruler size={16} className="text-slate-400 sm:size-[18px]" />
                {boothSize}
              </span>
              <span className="flex items-center gap-2">
                <Zap size={16} className="text-slate-400 sm:size-[18px]" />
                {powerText}
              </span>
              <span className="flex items-center gap-2">
                <Users size={16} className="text-slate-400 sm:size-[18px]" />
                {vendorText}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5 sm:mt-6 sm:pt-6">
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 sm:text-[13px]">Status</p>
            <span
              className="rounded-full border px-2.5 py-1 text-[11px] font-medium sm:px-3 sm:text-sm"
              style={{ background: c.fill, color: c.stroke, borderColor: `${c.stroke}40` }}
            >
              {c.label}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
            {statusButtons.map((s) => {
              const active = booth.status === s;
              return (
                <button
                  key={s}
                  onClick={() => onPatch?.({ status: s })}
                  className={`flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-medium transition-colors sm:min-h-[68px] sm:gap-3 sm:px-4 sm:text-lg ${active ? "border-red-300 bg-red-50 text-red-600" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}
                >
                  {s === "available" && <CheckCircle2 size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  {s === "reserved" && <CalendarDays size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  {s === "paid" && <CreditCard size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  {s === "pending" && <Clock3 size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  {s === "sponsor" && <Star size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  {s === "unavailable" && <Ban size={20} strokeWidth={1.8} className="sm:size-[26px]" />}
                  <span>{STATUS_COLORS[s].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5 sm:mt-6 sm:pt-6">
          <VendorInspectorSection booth={booth} booths={booths} onPatch={onPatch} />
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Show day</p>
          <button
            onClick={() => onPatch?.({
              checked_in: !booth.checked_in,
              checked_in_at: booth.checked_in ? null : new Date().toISOString(),
            })}
            className={`flex min-h-[48px] w-full items-center justify-center rounded-2xl border px-4 py-2 text-sm font-medium ${booth.checked_in ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-700"}`}
          >
            {booth.checked_in ? "Checked in · tap to undo" : "Check in vendor"}
          </button>
          <label className="mt-3 block rounded-2xl bg-slate-50 p-3 text-[10px] uppercase tracking-[0.16em] text-slate-500">Notes
            <textarea
              key={`${booth.id}-notes`}
              defaultValue={booth.notes ?? ""}
              onBlur={(e) => onPatch?.({ notes: e.currentTarget.value })}
              rows={3}
              placeholder="Space notes, arrival issues, power needs…"
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </label>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5 sm:mt-6 sm:pt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">Price</p>
              <input
                type="number"
                defaultValue={booth.price}
                onBlur={(e) => {
                  const value = Number(e.currentTarget.value);
                  if (!isNaN(value)) onPatch?.({ price: value });
                }}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 sm:text-base"
              />
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">Size</p>
              <p className="mt-2 text-sm text-slate-900 sm:text-base">{boothSize}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">X</p>
              <input defaultValue={booth.x} onBlur={(e)=>onPatch?.({x:Number(e.currentTarget.value)||0})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 sm:text-base"/>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">Y</p>
              <input defaultValue={booth.y} onBlur={(e)=>onPatch?.({y:Number(e.currentTarget.value)||0})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 sm:text-base"/>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">W</p>
              <input defaultValue={booth.w} onBlur={(e)=>onPatch?.({w:Number(e.currentTarget.value)||1})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 sm:text-base"/>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:text-[11px]">H</p>
              <input defaultValue={booth.h} onBlur={(e)=>onPatch?.({h:Number(e.currentTarget.value)||1})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 sm:text-base"/>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
            <button onClick={onDuplicate} className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:py-3">Duplicate</button>
            <button onClick={onDelete} className="rounded-2xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 sm:py-3">Delete</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LibraryItem({ item, onPick, onHoldDrag }: { item: string; onPick: (item: string) => void; onHoldDrag?: (item: string, clientX: number, clientY: number) => void }) {
  const holdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const latestRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);
  const clearHold = () => {
    if (holdRef.current != null) window.clearTimeout(holdRef.current);
    holdRef.current = null;
  };
  return (
    <button
      type="button"
      onClick={() => { if (!draggedRef.current) onPick(item); draggedRef.current = false; }}
      onPointerDown={(e) => {
        if (!onHoldDrag || e.pointerType === "mouse") return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        draggedRef.current = false;
        originRef.current = { x: e.clientX, y: e.clientY };
        latestRef.current = { x: e.clientX, y: e.clientY };
        clearHold();
        holdRef.current = window.setTimeout(() => {
          const point = latestRef.current ?? { x: e.clientX, y: e.clientY };
          draggedRef.current = true;
          onHoldDrag(item, point.x, point.y);
        }, 380);
      }}
      onPointerMove={(e) => {
        latestRef.current = { x: e.clientX, y: e.clientY };
        const origin = originRef.current;
        if (!origin || draggedRef.current) return;
        if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 10) clearHold();
      }}
      onPointerUp={clearHold}
      onPointerCancel={clearHold}
      className="flex flex-col items-center gap-1 p-2 rounded bg-secondary/50 hover:bg-secondary border border-border/40 transition-colors"
    >
      <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
        <LayoutGrid size={14} className="text-muted-foreground"/>
      </div>
      <span className="text-[9px] text-center text-muted-foreground leading-tight">{item}</span>
    </button>
  );
}

// ΓöÇΓöÇΓöÇ Object Library ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function ObjectLibrary({ onPick, onHoldDrag }: { onPick: (item: string) => void; onHoldDrag?: (item: string, clientX: number, clientY: number) => void }) {
  const [open, setOpen] = useState<string[]>(["Rental Options"]);
  const toggle = (l:string) => setOpen(o=>o.includes(l)?o.filter(x=>x!==l):[...o,l]);
  return (
    <div className="flex flex-col overflow-y-auto h-full" style={{scrollbarWidth:"none"}}>
      <div className="px-3 py-2 sticky top-0 bg-card z-10 border-b border-border">
        <div className="flex items-center gap-2 bg-input rounded px-2 py-1.5">
          <Search size={11} className="text-muted-foreground shrink-0"/>
          <input placeholder="Search objects..." className="flex-1 bg-transparent text-xs outline-none text-foreground placeholder:text-muted-foreground"/>
        </div>
      </div>
      {OBJ_CATEGORIES.map((cat)=>(
        <div key={cat.label} className="border-b border-border">
          <button className="w-full flex items-center justify-between px-3 py-2 hover:bg-secondary/50" onClick={()=>toggle(cat.label)}>
            <span className="text-[11px] font-medium text-foreground">{cat.label}</span>
            <ChevronDown size={12} className={`text-muted-foreground transition-transform ${open.includes(cat.label)?"":"-rotate-90"}`}/>
          </button>
          {open.includes(cat.label) && (
            <div className="grid grid-cols-2 gap-1.5 px-3 pb-3">
              {cat.items.map((item)=>(
                <LibraryItem key={item} item={item} onPick={onPick} onHoldDrag={onHoldDrag}/>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ΓöÇΓöÇΓöÇ Layers Panel ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function LayersPanel({
  layers,
  onToggle,
}: {
  layers: LayerRow[];
  onToggle: (id: string, patch: { visible?: boolean; locked?: boolean }) => void;
}) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 flex items-center justify-between border-b border-border">
        <span className="text-[11px] font-medium text-foreground">Layers</span>
      </div>
      <div className="flex-1 overflow-y-auto" style={{scrollbarWidth:"none"}}>
        {layers.length === 0 && <div className="p-4 text-[11px] text-muted-foreground">No layers</div>}
        {layers.map((layer)=>(
          <div key={layer.id} className="flex items-center gap-2 px-3 py-2 hover:bg-secondary/40 group border-b border-border/40">
            <div className="w-2 h-2 rounded-full shrink-0" style={{background: layer.color ?? "#888"}}/>
            <span className={`flex-1 text-[11px] ${layer.visible?"text-foreground":"text-muted-foreground line-through"}`}>{layer.name}</span>
            <button onClick={()=>onToggle(layer.id, { visible: !layer.visible })} className="min-h-8 min-w-8 p-1">
              {layer.visible?<Eye size={14} className="text-muted-foreground"/>:<EyeOff size={14} className="text-muted-foreground"/>}
            </button>
            <button onClick={()=>onToggle(layer.id, { locked: !layer.locked })} className="min-h-8 min-w-8 p-1">
              {layer.locked?<Lock size={14} className="text-muted-foreground"/>:<Unlock size={14} className="text-muted-foreground"/>}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ΓöÇΓöÇΓöÇ Legend ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function Legend({ booths }: { booths: Booth[] }) {
  const counts: Record<BoothStatus,number> = { available:0,reserved:0,paid:0,pending:0,sponsor:0,unavailable:0 };
  booths.forEach(b=>counts[b.status]++);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {(Object.entries(STATUS_COLORS) as [BoothStatus, typeof STATUS_COLORS[BoothStatus]][]).map(([st,c])=>(
        <div key={st} className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm border" style={{background:c.fill, borderColor:c.stroke}}/>
          <span className="text-[10px] text-muted-foreground capitalize">{c.label} <span className="text-foreground/60">{counts[st]}</span></span>
        </div>
      ))}
    </div>
  );
}

// ΓöÇΓöÇΓöÇ Bottom sheet & mobile dock (unchanged look) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function BottomSheet({ open, title, onClose, hidden, children }: { open:boolean; title:string; onClose:()=>void; hidden?:boolean; children:React.ReactNode }) {
  if (!open) return null;
  return (
    <>
      <div className={`fixed inset-0 bg-black/40 z-[55] md:hidden ${hidden ? "opacity-0" : ""}`} onClick={onClose}/>
      <div className={`fixed left-0 right-0 z-[60] md:hidden bg-card border-t border-border rounded-t-2xl shadow-2xl ${hidden ? "opacity-0" : ""}`} style={{bottom:"7.25rem", maxHeight:"62vh", display:"flex", flexDirection:"column"}}>
        <div className="flex flex-col items-center pt-2 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30"/>
          <div className="flex items-center justify-between w-full px-4 pt-2">
            <span className="text-sm font-semibold text-foreground">{title}</span>
            <button onClick={onClose} className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-secondary" aria-label="Close"><X size={16} className="text-muted-foreground"/></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto pb-4" style={{scrollbarWidth:"none"}}>{children}</div>
      </div>
    </>
  );
}

function TBtn({ icon:Icon, label, accent, onClick }: { icon:React.ElementType; label:string; accent?:boolean; onClick?: ()=>void }) {
  return (
    <button title={label} onClick={onClick}
      className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${accent?"text-primary hover:bg-primary/10":"text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
      <Icon size={14} strokeWidth={1.5}/>
    </button>
  );
}
function SToggle({ label, active, onClick, icon:Icon }: { label:string; active:boolean; onClick:()=>void; icon:React.ElementType }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1 text-[10px] transition-colors ${active?"text-primary":"text-muted-foreground hover:text-foreground"}`}>
      <Icon size={11}/>{label}
    </button>
  );
}

// ΓöÇΓöÇΓöÇ App ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
export default function WorkspaceApp() {
  const { isMobile, isTablet, isDesktop } = useBreakpoint();
  const ctx = useWorkspaceCtx();
  const navigate = useNavigate();

  const [activeTool, setActiveTool] = useState<Tool>("select");
  const [activeTab, setActiveTab] = useState("objects");
  const [mode, setMode] = useState<Mode>("design");
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [layerState, setLayerState] = useState<Record<string, { visible: boolean; locked: boolean }>>({});

  const workspaceMode: WorkspaceMode = ctx?.workspaceMode ?? "blank";

  // Booth state (editable copy of ctx.booths). NEVER fall back to demo data ΓÇö
  // an empty venue must render an empty canvas. Example data is only used when a
  // caller explicitly passes it via WorkspaceDataProvider in example mode.
  const [booths, setBooths] = useState<Booth[]>(() => ctx?.booths ?? []);
  useEffect(()=>{ setBooths(ctx?.booths ?? []); }, [ctx?.booths]);


  const [placed, setPlaced] = useState<PlacedObj[]>(() => ctx?.objects ?? []);
  useEffect(() => { setPlaced(ctx?.objects ?? []); }, [ctx?.objects]);

  // Background (image upload or satellite map). Rendered behind everything.
  type Background = { url: string; x: number; y: number; w: number; h: number; opacity: number; locked: boolean; label: string; rotation?: number } | null;
  const bgStorageKey = `ws-bg::${ctx?.venueName ?? "default"}::${ctx?.eventName ?? "default"}`;
  const [background, setBackground] = useState<Background>(() => ctx?.initialBackground ?? null);
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>(() => ctx?.initialCanvas ?? { w: DEFAULT_WORLD_W, h: DEFAULT_WORLD_H });
  useEffect(() => { if (ctx?.initialCanvas) setCanvasSize(ctx.initialCanvas); }, [ctx?.initialCanvas]);
  const rooms = ctx?.initialRooms ?? [];
  const [activeRoomId, setActiveRoomId] = useState<string>(() => ctx?.defaultRoom ?? rooms[0]?.id ?? "all");
  useEffect(() => {
    if (!rooms.length) {
      setActiveRoomId("all");
      return;
    }
    setActiveRoomId((current) => (current === "all" || rooms.some((room) => room.id === current) ? current : (ctx?.defaultRoom ?? rooms[0].id)));
  }, [ctx?.defaultRoom, rooms]);
  const roomVisible = (roomId?: string) => !rooms.length || activeRoomId === "all" || roomId === activeRoomId;
  const WORLD_W = canvasSize.w;
  const WORLD_H = canvasSize.h;
  const bgLoadedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    // Production blank workspaces are persistence-backed. Do not hydrate any
    // implicit browser fallback that could make a new venue look pre-populated.
    if (ctx?.initialBackground !== undefined) {
      setBackground(ctx?.initialBackground ?? null);
      bgLoadedRef.current = true;
      return;
    }
    if (workspaceMode === "blank") {
      setBackground(null);
      bgLoadedRef.current = true;
      return;
    }
    try {
      const raw = window.localStorage.getItem(bgStorageKey);
      if (raw) setBackground(JSON.parse(raw));
    } catch { /* ignore */ }
    bgLoadedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgStorageKey, ctx?.initialBackground, workspaceMode]);
  useEffect(() => {
    if (!bgLoadedRef.current || typeof window === "undefined") return;
    if (ctx?.onSave || workspaceMode === "blank") return; // blank/persisted workspaces don't shadow with localStorage
    try {
      if (background) window.localStorage.setItem(bgStorageKey, JSON.stringify(background));
      else window.localStorage.removeItem(bgStorageKey);
    } catch { /* ignore quota */ }
  }, [background, bgStorageKey, ctx?.onSave, workspaceMode]);

  const [bgPanelOpen, setBgPanelOpen] = useState(false);
  const [bgAddress, setBgAddress] = useState("");
  const [bgLoading, setBgLoading] = useState(false);
  const fetchSatFn = useServerFn(fetchSatelliteImageForWorkspace);

  const placeBackground = (url: string, label: string) => {
    const w = Math.round(WORLD_W * 0.75);
    const h = w;
    setBackground({
      url,
      x: (WORLD_W - w) / 2,
      y: (WORLD_H - h) / 2,
      w, h,
      opacity: 0.9,
      locked: false,
      label,
    });
  };
  const onUploadImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        placeBackground(reader.result, file.name);
        toast.success(`Added ${file.name} as background`);
      }
    };
    reader.readAsDataURL(file);
  };
  const onFetchSatellite = async () => {
    if (!bgAddress.trim()) { toast.error("Enter an address"); return; }
    setBgLoading(true);
    try {
      const res = await fetchSatFn({ data: { address: bgAddress.trim() } });
      placeBackground(res.dataUrl, res.address);
      toast.success(`Loaded satellite for ${res.address}`);
      setBgAddress("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Satellite load failed");
    } finally {
      setBgLoading(false);
    }
  };

  const onBgPointerDown = (e: React.PointerEvent) => {
    if (!background || background.locked) return;
    if (activeTool !== "select") return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    gestureRef.current = { kind: "bg-drag", startWorld: clientToWorld(e.clientX, e.clientY), orig: { x: background.x, y: background.y } };
  };
  const onBgHandlePointerDown = (e: React.PointerEvent, handle: string) => {
    if (!background || background.locked) return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (handle === "rotate") {
      const center = { x: background.x + background.w/2, y: background.y + background.h/2 };
      const w = clientToWorld(e.clientX, e.clientY);
      const startAngle = Math.atan2(w.y - center.y, w.x - center.x) * 180/Math.PI;
      gestureRef.current = { kind: "bg-rotate", center, startAngle, origRot: background.rotation ?? 0 };
      return;
    }
    gestureRef.current = { kind: "bg-resize", handle, startWorld: clientToWorld(e.clientX, e.clientY), orig: { x: background.x, y: background.y, w: background.w, h: background.h } };
  };



  // Selection: set of ids (both booths and placed objects share id space; placed ids prefixed "p:")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  const derivedLayers: LayerRow[] = useMemo(() => {
    return LAYER_DEFS.map((layer) => ({
      id: layer.id,
      name: layer.name,
      color: layer.color,
      visible: layerState[layer.id]?.visible ?? true,
      locked: layerState[layer.id]?.locked ?? (layer.id === "background"),
      kind: layer.id,
    }));
  }, [layerState]);
  const layerVisible = (id: string) => layerState[id]?.visible ?? true;
  const toggleLayer = (id: string, patch: { visible?: boolean; locked?: boolean }) => {
    setLayerState((prev) => ({
      ...prev,
      [id]: {
        visible: patch.visible ?? prev[id]?.visible ?? true,
        locked: patch.locked ?? prev[id]?.locked ?? (id === "background"),
      },
    }));
  };

  // ΓöÇΓöÇΓöÇ Unsaved-changes / session protection ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "dirty">("saved");
  const initialSigRef = useRef<string | null>(null);
  const currentSig = useMemo(
    () => JSON.stringify({ b: booths, p: placed, bg: background, cv: canvasSize }),
    [booths, placed, background, canvasSize],
  );
  useEffect(() => {
    // Hydrate baseline after the first render receives ctx.
    if (initialSigRef.current === null) {
      initialSigRef.current = currentSig;
      return;
    }
    if (currentSig !== initialSigRef.current && saveStatus !== "saving") {
      setSaveStatus("dirty");
    }
  }, [currentSig, saveStatus]);
  // Reset baseline whenever the incoming ctx changes (fresh load).
  useEffect(() => {
    initialSigRef.current = null;
    setSaveStatus("saved");
  }, [ctx?.venueName, ctx?.eventName, ctx?.booths, ctx?.objects]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveStatus === "dirty") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveStatus]);

  // Undo/redo
  type Snapshot = { booths: Booth[]; placed: PlacedObj[] };
  const historyRef = useRef<Snapshot[]>([]);
  const futureRef = useRef<Snapshot[]>([]);
  const pushHistory = useCallback(() => {
    historyRef.current.push({ booths: booths.map(b=>({...b})), placed: placed.map(p=>({...p})) });
    if (historyRef.current.length > 100) historyRef.current.shift();
    futureRef.current = [];
  }, [booths, placed]);
  const undo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) { toast.message("Nothing to undo"); return; }
    futureRef.current.push({ booths: booths.map(b=>({...b})), placed: placed.map(p=>({...p})) });
    setBooths(prev.booths); setPlaced(prev.placed);
  }, [booths, placed]);
  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) { toast.message("Nothing to redo"); return; }
    historyRef.current.push({ booths: booths.map(b=>({...b})), placed: placed.map(p=>({...p})) });
    setBooths(next.booths); setPlaced(next.placed);
  }, [booths, placed]);

  // Zoom / pan (viewport transform, world coords stay 0..W/H)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [viewSize, setViewSize] = useState({ w: DEFAULT_WORLD_W, h: DEFAULT_WORLD_H });
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const fittedRef = useRef(false);
  const userMovedViewRef = useRef(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<null | { dist: number; zoom: number; pan: { x: number; y: number }; mid: { x: number; y: number } }>(null);
  const clientToWorld = useCallback((cx: number, cy: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    const ctm = svg.getScreenCTM(); if (!ctm) return { x:0, y:0 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom };
  }, [pan, zoom]);

  const snap = useCallback((v: number) => snapEnabled ? Math.round(v / GRID_SIZE) * GRID_SIZE : Math.round(v), [snapEnabled]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setViewSize({ w: rect.width, h: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fitMap = useCallback(() => {
    const items = [
      ...booths.filter((b) => roomVisible(b.roomId)).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
      ...placed.filter((p) => roomVisible(p.roomId)).map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
    ];
    let minX = 0, minY = 0, maxX = WORLD_W, maxY = WORLD_H;
    if (items.length) {
      minX = Math.min(...items.map((i) => i.x)) - 24;
      minY = Math.min(...items.map((i) => i.y)) - 24;
      maxX = Math.max(...items.map((i) => i.x + i.w)) + 24;
      maxY = Math.max(...items.map((i) => i.y + i.h)) + 24;
    }
    const bw = Math.max(80, maxX - minX);
    const bh = Math.max(80, maxY - minY);
    const nextZoom = Math.min(4, Math.max(0.2, Math.min(viewSize.w / bw, viewSize.h / bh)));
    setZoom(nextZoom);
    setPan({
      x: (viewSize.w - bw * nextZoom) / 2 - minX * nextZoom,
      y: (viewSize.h - bh * nextZoom) / 2 - minY * nextZoom,
    });
  }, [booths, placed, viewSize.w, viewSize.h, WORLD_W, WORLD_H, activeRoomId, rooms.length]);

  useEffect(() => {
    userMovedViewRef.current = false;
  }, [activeRoomId]);

  useEffect(() => {
    if (userMovedViewRef.current) return;
    if (viewSize.w < 40 || viewSize.h < 40) return;
    fitMap();
    fittedRef.current = true;
  }, [fitMap, viewSize.w, viewSize.h, booths.length, placed.length, activeRoomId]);

  // Gestures
  type Gesture =
    | { kind: "idle" }
    | { kind: "drag"; startWorld: {x:number;y:number}; startClient: {x:number;y:number}; origMap: Map<string, {x:number;y:number}>; lastMap: Map<string, {x:number;y:number}>; hasMoved: boolean; touch: boolean; historyPushed: boolean }
    | { kind: "resize"; id: string; handle: string; startWorld: {x:number;y:number}; orig: {x:number;y:number;w:number;h:number} }
    | { kind: "rotate"; id: string; center: {x:number;y:number}; startAngle: number; origRot: number }
    | { kind: "marquee"; start: {x:number;y:number}; end: {x:number;y:number}; add: boolean }
    | { kind: "pan"; startClient: {x:number;y:number}; startPan: {x:number;y:number}; moved: boolean }
    | { kind: "bg-drag"; startWorld: {x:number;y:number}; orig: {x:number;y:number} }
    | { kind: "bg-resize"; handle: string; startWorld: {x:number;y:number}; orig: {x:number;y:number;w:number;h:number} }
    | { kind: "bg-rotate"; center: {x:number;y:number}; startAngle: number; origRot: number };
  const gestureRef = useRef<Gesture>({ kind: "idle" });
  const [marquee, setMarquee] = useState<null | {x:number;y:number;w:number;h:number}>(null);
  const [draggingIds, setDraggingIds] = useState<Set<string>>(new Set());
  const [libraryGhost, setLibraryGhost] = useState<null | { item: string; x: number; y: number }>(null);

  const getObj = useCallback((id: string) => {
    if (id.startsWith("p:")) { const o = placed.find(p=>p.id===id); return o ? { x:o.x, y:o.y, w:o.w, h:o.h } : null; }
    const b = booths.find(x=>x.id===id); return b ? { x:b.x, y:b.y, w:b.w, h:b.h } : null;
  }, [booths, placed]);
  const setObjPos = (id: string, x: number, y: number) => {
    if (id.startsWith("p:")) setPlaced(ps=>ps.map(p=>p.id===id?{...p,x,y}:p));
    else { setBooths(bs=>bs.map(b=>b.id===id?{...b,x,y}:b)); setDirty(d=>{const n=new Set(d);n.add(id);return n;}); }
  };
  const setObjRect = (id: string, x:number,y:number,w:number,h:number) => {
    if (id.startsWith("p:")) setPlaced(ps=>ps.map(p=>p.id===id?{...p,x,y,w,h}:p));
    else { setBooths(bs=>bs.map(b=>b.id===id?{...b,x,y,w,h}:b)); setDirty(d=>{const n=new Set(d);n.add(id);return n;}); }
  };

  // Booth pointer down (body)
  const expandGroup = (id: string) => {
    if (!id.startsWith("p:")) return [id];
    const obj = placed.find((p) => p.id === id);
    if (!obj) return [id];
    const pathKinds = new Set(["walkway", "road", "service_road", "emergency_lane", "fence"]);
    if (obj.groupId) return placed.filter((p) => p.groupId === obj.groupId).map((p) => p.id);
    if (!pathKinds.has(obj.kind)) return [id];
    const group = new Set<string>([obj.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const candidate of placed) {
        if (group.has(candidate.id) || candidate.kind !== obj.kind) continue;
        for (const memberId of group) {
          const member = placed.find((p) => p.id === memberId);
          if (member && rectsTouch(member, candidate)) {
            group.add(candidate.id);
            grew = true;
            break;
          }
        }
      }
    }
    return Array.from(group);
  };

  const onPointerDownBoothBody = (e: React.PointerEvent, id: string) => {
    if (activeTool !== "select") return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const grouped = expandGroup(id);
    let nextSel = selectedIds;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      nextSel = new Set(selectedIds);
      if (nextSel.has(id)) grouped.forEach((gid) => nextSel.delete(gid));
      else grouped.forEach((gid) => nextSel.add(gid));
    } else if (!selectedIds.has(id)) {
      nextSel = new Set(grouped);
    }
    setSelectedIds(nextSel);
    setPrimaryId(id);
    if (isTablet) setRightOpen(true);
    const startWorld = clientToWorld(e.clientX, e.clientY);
    const origMap = new Map<string, {x:number;y:number}>();
    nextSel.forEach(sid => { const o = getObj(sid); if (o) origMap.set(sid, {x:o.x, y:o.y}); });
    gestureRef.current = { kind: "drag", startWorld, startClient: { x: e.clientX, y: e.clientY }, origMap, lastMap: new Map(origMap), hasMoved: false, touch: e.pointerType !== "mouse", historyPushed: false };
  };
  const onPointerDownHandle = (e: React.PointerEvent, id: string, handle: string) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const o = getObj(id); if (!o) return;
    pushHistory();
    if (handle === "rotate") {
      const center = { x: o.x + o.w/2, y: o.y + o.h/2 };
      const w = clientToWorld(e.clientX, e.clientY);
      const startAngle = Math.atan2(w.y - center.y, w.x - center.x) * 180/Math.PI;
      const origRot = id.startsWith("p:")
        ? (placed.find(p=>p.id===id)?.rotation ?? 0)
        : (booths.find(b=>b.id===id)?.rotation ?? 0);
      gestureRef.current = { kind: "rotate", id, center, startAngle, origRot };
      return;
    }
    gestureRef.current = { kind: "resize", id, handle, startWorld: clientToWorld(e.clientX, e.clientY), orig: {...o} };
  };

  // SVG background pointer down (marquee or pan or place)
  const onSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const w = clientToWorld(e.clientX, e.clientY);
    if (activeTool === "pan" || e.button === 1 || e.altKey || e.pointerType === "touch") {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      gestureRef.current = { kind: "pan", startClient: { x: e.clientX, y: e.clientY }, startPan: { ...pan }, moved: false };
      return;
    }
    if (activeTool === "select") {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      gestureRef.current = { kind: "marquee", start: w, end: w, add: e.shiftKey||e.metaKey||e.ctrlKey };
      setMarquee({ x: w.x, y: w.y, w: 0, h: 0 });
      if (!e.shiftKey && !e.metaKey && !e.ctrlKey) { setSelectedIds(new Set()); setPrimaryId(null); }
      return;
    }
    // Placement tools
    placeObjectAt(activeTool, w.x, w.y);
  };

  const roomForPlacement = (x: number, y: number) => {
    if (!rooms.length) return undefined;
    if (activeRoomId !== "all") return activeRoomId;
    let bestId = rooms[0]?.id;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const room of rooms) {
      const items = [
        ...booths.filter((booth) => booth.roomId === room.id),
        ...placed.filter((object) => object.roomId === room.id),
      ];
      if (!items.length) continue;
      const cx = items.reduce((sum, item) => sum + item.x + item.w / 2, 0) / items.length;
      const cy = items.reduce((sum, item) => sum + item.y + item.h / 2, 0) / items.length;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = room.id;
      }
    }
    return bestId;
  };

  const placeObjectAt = (tool: Tool, wx: number, wy: number) => {
    pushHistory();
    // Rental Options ΓÇö all placements create a Rentable Space (Booth object).
    const rentalVariant: RentalVariant | undefined =
      tool === "booth" ? "standard_booth" : RENTAL_VARIANT_BY_TOOL[tool];
    if (rentalVariant) {
      const spec = RENTAL_VARIANTS[rentalVariant];
      const nextIdx = booths.length + 1;
      const id = `NB${nextIdx}`;
      const nb: Booth = makeBooth(id, "N", nextIdx, snap(wx - spec.w/2), snap(wy - spec.h/2), spec.w, spec.h, "available", { variant: rentalVariant, roomId: roomForPlacement(wx, wy) });
      setBooths(bs => [...bs, nb]);
      setSelectedIds(new Set([id])); setPrimaryId(id);
      setDirty(d=>{const n=new Set(d);n.add(id);return n;});
      toast.success(`Added ${spec.label} ${id}`);
      setActiveTool("select");
      return;
    }

    // Furniture tools ΓåÆ placed objects with furniture=true (non-rentable).
    const furnitureKindMap: Partial<Record<Tool, PlacedObj["kind"]>> = {
      furn_table4:"furn_table4", furn_table6:"table6", furn_table8:"table8", furn_tableRound:"tableRound",
      furn_cocktail:"cocktail_table", furn_banquet:"furn_banquet",
      furn_folding_chair:"furn_folding_chair", furn_banquet_chair:"furn_banquet_chair",
      furn_ceremony_chair:"furn_ceremony_chair", furn_bar_stool:"furn_bar_stool",
      furn_display_table:"furn_display_table", furn_display_rack:"furn_display_rack",
      furn_display_shelf:"furn_display_shelf", furn_podium:"furn_podium",
      furn_couch:"furn_couch", furn_bench:"bench", furn_picnic:"picnic_table",
    };

    const kindMap: Record<string, PlacedObj["kind"]> = {
      tree:"tree", building:"building", stage:"stage", parking:"parking", fence:"fence",
      rect:"rect", text:"text", road:"road", walkway:"walkway",
      table6:"table6", table8:"table8", tableRound:"tableRound", chair:"chair",
      pavilion:"pavilion", tent:"tent", ticket_booth:"ticket_booth", info_booth:"info_booth", food_truck:"food_truck",
      restroom:"restroom", atm:"atm", trash:"trash", bench:"bench", picnic_table:"picnic_table",
      electrical:"electrical", generator:"generator", water_hookup:"water_hookup", sewer:"sewer",
      oak_tree:"oak_tree", pine_tree:"pine_tree", shrub:"shrub", flower_bed:"flower_bed",
      cocktail_table:"cocktail_table", service_road:"service_road", emergency_lane:"emergency_lane",
      door:"door", double_door:"double_door", ramp:"ramp", hallway:"hallway", area:"area",
      ...(furnitureKindMap as Record<string, PlacedObj["kind"]>),
    };
    const kind = kindMap[tool]; if (!kind) { toast.message(`Tool "${tool}" ΓÇö click canvas to place`); return; }
    const defaults: Record<string,{w:number;h:number;label?:string}> = {
      tree:{w:32,h:32}, building:{w:90,h:60,label:"BUILDING"}, stage:{w:120,h:60}, parking:{w:80,h:60,label:"PARKING"},
      fence:{w:120,h:8}, rect:{w:80,h:60}, text:{w:80,h:20,label:"Text"},
      road:{w:160,h:28}, walkway:{w:120,h:20},
      table6:{w:60,h:25,label:"6ΓÇ▓"}, table8:{w:80,h:25,label:"8ΓÇ▓"},
      tableRound:{w:50,h:50,label:"60ΓÇ│"}, chair:{w:14,h:14},
      pavilion:{w:140,h:80}, tent:{w:80,h:70}, ticket_booth:{w:60,h:50}, info_booth:{w:56,h:50},
      food_truck:{w:110,h:50}, restroom:{w:70,h:50}, atm:{w:36,h:44}, trash:{w:24,h:28},
      bench:{w:48,h:16}, picnic_table:{w:70,h:36},
      electrical:{w:28,h:28}, generator:{w:60,h:40}, water_hookup:{w:26,h:26}, sewer:{w:26,h:26},
      oak_tree:{w:44,h:44}, pine_tree:{w:36,h:44}, shrub:{w:24,h:20}, flower_bed:{w:60,h:24},
      cocktail_table:{w:28,h:28},
      service_road:{w:120,h:22}, emergency_lane:{w:160,h:22},
      // Furniture defaults
      furn_table4:{w:42,h:18,label:"4ΓÇ▓"}, furn_table6:{w:60,h:18,label:"6ΓÇ▓"}, furn_table8:{w:80,h:18,label:"8ΓÇ▓"},
      furn_tableRound:{w:50,h:50,label:'60"'}, furn_cocktail:{w:28,h:28}, furn_banquet:{w:96,h:34,label:"Banquet"},
      furn_folding_chair:{w:14,h:14}, furn_banquet_chair:{w:14,h:14},
      furn_ceremony_chair:{w:14,h:14}, furn_bar_stool:{w:14,h:14},
      furn_display_table:{w:60,h:22,label:"Display"}, furn_display_rack:{w:36,h:16,label:"Rack"},
      furn_display_shelf:{w:60,h:14,label:"Shelf"}, furn_podium:{w:22,h:22,label:"Podium"},
      furn_couch:{w:70,h:26,label:"Couch"}, furn_bench:{w:48,h:16}, furn_picnic:{w:70,h:36},
      door:{w:36,h:36,label:"DOOR"}, double_door:{w:64,h:36,label:"DOORS"},
      ramp:{w:120,h:28,label:"RAMP"}, hallway:{w:48,h:90,label:"HALL"}, area:{w:90,h:48,label:"Area"},
    };

    const d = defaults[tool] ?? { w:60,h:40 };
    const id = `p:${Date.now().toString(36)}`;
    const isFurniture = tool.startsWith("furn_");
    const pathKinds = new Set(["walkway", "road", "service_road", "emergency_lane", "fence"]);
    const neighbor = pathKinds.has(kind)
      ? [...placed].reverse().find((p) => p.kind === kind && rectsTouch(p, { x: snap(wx - d.w/2), y: snap(wy - d.h/2), w: d.w, h: d.h }))
      : undefined;
    const groupId = neighbor?.groupId ?? (neighbor ? neighbor.id : (pathKinds.has(kind) ? id : undefined));
    const obj: PlacedObj = { id, kind, x: snap(wx - d.w/2), y: snap(wy - d.h/2), w: d.w, h: d.h, label: d.label, rotation: 0, furniture: isFurniture, groupId, roomId: roomForPlacement(wx, wy) };
    setPlaced(ps => {
      const next = [...ps, obj];
      if (neighbor && !neighbor.groupId && groupId) {
        return next.map((p) => p.id === neighbor.id ? { ...p, groupId } : p);
      }
      return next;
    });
    setSelectedIds(new Set([id])); setPrimaryId(id);
    toast.success(`Placed ${tool}`);
    setActiveTool("select");
  };

  const onSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const g = gestureRef.current;
    if (g.kind === "idle") return;
    if (g.kind === "pan") {
      const dx = e.clientX - g.startClient.x, dy = e.clientY - g.startClient.y;
      if (Math.hypot(dx, dy) > 4) {
        g.moved = true;
        userMovedViewRef.current = true;
        setPan({ x: g.startPan.x + dx, y: g.startPan.y + dy });
      }
      return;
    }
    const w = clientToWorld(e.clientX, e.clientY);
    if (g.kind === "drag") {
      const screenDist = Math.hypot(e.clientX - g.startClient.x, e.clientY - g.startClient.y);
      if (!g.hasMoved && screenDist < 8) return;
      if (!g.historyPushed) {
        pushHistory();
        g.historyPushed = true;
      }
      const dx = w.x - g.startWorld.x, dy = w.y - g.startWorld.y;
      g.origMap.forEach((orig, id) => {
        const nextX = g.touch ? orig.x + dx : snap(orig.x + dx);
        const nextY = g.touch ? orig.y + dy : snap(orig.y + dy);
        g.lastMap.set(id, { x: nextX, y: nextY });
        setObjPos(id, nextX, nextY);
      });
      if (!g.hasMoved) setDraggingIds(new Set(g.origMap.keys()));
      g.hasMoved = true;
    } else if (g.kind === "resize") {
      const dx = w.x - g.startWorld.x, dy = w.y - g.startWorld.y;
      let { x, y, w: ww, h: hh } = g.orig;
      if (g.handle.includes("e")) ww = Math.max(12, g.orig.w + dx);
      if (g.handle.includes("s")) hh = Math.max(12, g.orig.h + dy);
      if (g.handle.includes("w")) { const nx = Math.min(g.orig.x + dx, g.orig.x + g.orig.w - 12); ww = g.orig.w + (g.orig.x - nx); x = nx; }
      if (g.handle.includes("n")) { const ny = Math.min(g.orig.y + dy, g.orig.y + g.orig.h - 12); hh = g.orig.h + (g.orig.y - ny); y = ny; }
      setObjRect(g.id, snap(x), snap(y), snap(ww), snap(hh));
    } else if (g.kind === "bg-drag") {
      const dx = w.x - g.startWorld.x, dy = w.y - g.startWorld.y;
      setBackground(b => b ? { ...b, x: g.orig.x + dx, y: g.orig.y + dy } : b);
    } else if (g.kind === "bg-resize") {
      const dx = w.x - g.startWorld.x, dy = w.y - g.startWorld.y;
      let { x, y, w: ww, h: hh } = g.orig;
      if (g.handle.includes("e")) ww = Math.max(20, g.orig.w + dx);
      if (g.handle.includes("s")) hh = Math.max(20, g.orig.h + dy);
      if (g.handle.includes("w")) { const nx = Math.min(g.orig.x + dx, g.orig.x + g.orig.w - 20); ww = g.orig.w + (g.orig.x - nx); x = nx; }
      if (g.handle.includes("n")) { const ny = Math.min(g.orig.y + dy, g.orig.y + g.orig.h - 20); hh = g.orig.h + (g.orig.y - ny); y = ny; }
      setBackground(b => b ? { ...b, x, y, w: ww, h: hh } : b);
    } else if (g.kind === "bg-rotate") {
      const cur = Math.atan2(w.y - g.center.y, w.x - g.center.x) * 180/Math.PI;
      let next = g.origRot + (cur - g.startAngle);
      if (e.shiftKey) next = Math.round(next / 15) * 15;
      next = ((next % 360) + 360) % 360;
      setBackground(b => b ? { ...b, rotation: next } : b);
    } else if (g.kind === "rotate") {
      const cur = Math.atan2(w.y - g.center.y, w.x - g.center.x) * 180/Math.PI;
      let next = g.origRot + (cur - g.startAngle);
      if (e.shiftKey) next = Math.round(next / 15) * 15;
      next = ((next % 360) + 360) % 360;
      if (g.id.startsWith("p:")) setPlaced(ps=>ps.map(p=>p.id===g.id?{...p,rotation:next}:p));
      else { setBooths(bs=>bs.map(b=>b.id===g.id?{...b,rotation:next}:b)); setDirty(d=>{const n=new Set(d);n.add(g.id);return n;}); }
    } else if (g.kind === "marquee") {
      const x = Math.min(g.start.x, w.x), y = Math.min(g.start.y, w.y);
      const mw = Math.abs(w.x - g.start.x), mh = Math.abs(w.y - g.start.y);
      setMarquee({ x, y, w: mw, h: mh });
      g.end = w;
    }

  };
  const onSvgPointerUp = () => {
    const g = gestureRef.current;
    if (g.kind === "drag" && g.hasMoved && g.touch) {
      g.lastMap.forEach((pos, id) => {
        setObjPos(id, snap(pos.x), snap(pos.y));
      });
    }
    if (g.kind === "drag") setDraggingIds(new Set());
    if (g.kind === "marquee" && marquee) {
      const inside = new Set<string>(g.add ? Array.from(selectedIds) : []);
      const box = marquee;
      booths.forEach(b => { if (roomVisible(b.roomId) && b.x < box.x+box.w && b.x+b.w > box.x && b.y < box.y+box.h && b.y+b.h > box.y) inside.add(b.id); });
      placed.forEach(p => { if (roomVisible(p.roomId) && p.x < box.x+box.w && p.x+p.w > box.x && p.y < box.y+box.h && p.y+p.h > box.y) inside.add(p.id); });
      setSelectedIds(inside);
      setPrimaryId(inside.size ? Array.from(inside)[0] : null);
      setMarquee(null);
    }
    if (g.kind === "pan" && !g.moved) {
      setSelectedIds(new Set());
      setPrimaryId(null);
    }
    gestureRef.current = { kind: "idle" };
  };

  // Keyboard
  useEffect(()=>{
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const meta = e.metaKey || e.ctrlKey;
      if (meta && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      if (meta && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); redo(); return; }
      if (meta && e.key.toLowerCase() === "a") { e.preventDefault(); const all = new Set<string>([...booths.filter(b=>roomVisible(b.roomId)).map(b=>b.id), ...placed.filter(p=>roomVisible(p.roomId)).map(p=>p.id)]); setSelectedIds(all); setPrimaryId(all.size?Array.from(all)[0]:null); return; }
      if (meta && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateSelection(); return; }
      if (meta && e.key.toLowerCase() === "s") { e.preventDefault(); handleSave(); return; }
      if (e.key === "Delete" || e.key === "Backspace") { if (selectedIds.size) { e.preventDefault(); deleteSelection(); } return; }
      if (e.key === "Escape") { setSelectedIds(new Set()); setPrimaryId(null); setActiveTool("select"); return; }
      if (!meta && e.key.toLowerCase() === "r" && selectedIds.size) {
        e.preventDefault();
        pushHistory();
        const step = e.shiftKey ? -15 : 15;
        selectedIds.forEach(id => {
          if (id.startsWith("p:")) setPlaced(ps=>ps.map(p=>p.id===id?{...p, rotation: (((p.rotation ?? 0) + step) % 360 + 360) % 360}:p));
          else { setBooths(bs=>bs.map(b=>b.id===id?{...b, rotation: (((b.rotation ?? 0) + step) % 360 + 360) % 360}:b)); setDirty(d=>{const n=new Set(d);n.add(id);return n;}); }
        });
        return;
      }
      const map: Record<string, Tool> = { v:"select", h:"pan", b:"booth", m:"measure" };
      const tool = map[e.key.toLowerCase()];
      if (tool) setActiveTool(tool);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const duplicateSelection = () => {
    if (!selectedIds.size) return;
    pushHistory();
    const newIds: string[] = [];
    const newBooths: Booth[] = [];
    const newPlaced: PlacedObj[] = [];
    selectedIds.forEach(id => {
      if (id.startsWith("p:")) {
        const o = placed.find(p=>p.id===id); if (!o) return;
        const nid = `p:${Date.now().toString(36)}${Math.random().toString(36).slice(2,5)}`;
        newPlaced.push({ ...o, id: nid, x: o.x + 20, y: o.y + 20 });
        newIds.push(nid);
      } else {
        const b = booths.find(x=>x.id===id); if (!b) return;
        const nid = `${b.id}┬╖${Math.random().toString(36).slice(2,4)}`;
        newBooths.push({ ...b, id: nid, x: b.x + 20, y: b.y + 20 });
        newIds.push(nid);
        setDirty(d=>{const n=new Set(d);n.add(nid);return n;});
      }
    });
    setBooths(bs => [...bs, ...newBooths]);
    setPlaced(ps => [...ps, ...newPlaced]);
    setSelectedIds(new Set(newIds));
    setPrimaryId(newIds[0] ?? null);
    toast.success(`Duplicated ${newIds.length}`);
  };
  const deleteSelection = () => {
    if (!selectedIds.size) return;
    pushHistory();
    setBooths(bs => bs.filter(b => !selectedIds.has(b.id)));
    setPlaced(ps => ps.filter(p => !selectedIds.has(p.id)));
    toast.success(`Deleted ${selectedIds.size}`);
    setSelectedIds(new Set()); setPrimaryId(null);
  };

  // Alignment / distribute
  const selectedBooths = useMemo(() => booths.filter(b => selectedIds.has(b.id)), [booths, selectedIds]);
  const selectedPlaced = useMemo(() => placed.filter(p => selectedIds.has(p.id)), [placed, selectedIds]);
  const alignAll = (fn: (rect: {x:number;y:number;w:number;h:number}, group: {x:number;y:number;w:number;h:number}) => {x?:number;y?:number}) => {
    const items = [...selectedBooths, ...selectedPlaced];
    if (items.length < 2) return;
    pushHistory();
    const minX = Math.min(...items.map(i=>i.x));
    const maxX = Math.max(...items.map(i=>i.x+i.w));
    const minY = Math.min(...items.map(i=>i.y));
    const maxY = Math.max(...items.map(i=>i.y+i.h));
    const group = { x:minX, y:minY, w:maxX-minX, h:maxY-minY };
    items.forEach(it => {
      const patch = fn({x:it.x,y:it.y,w:it.w,h:it.h}, group);
      const nx = patch.x ?? it.x, ny = patch.y ?? it.y;
      setObjPos(it.id, nx, ny);
    });
  };
  const distribute = (axis: "x" | "y") => {
    const items = [...selectedBooths, ...selectedPlaced];
    if (items.length < 3) { toast.message("Select 3+ to distribute"); return; }
    pushHistory();
    const sorted = [...items].sort((a,b)=> axis==="x" ? (a.x+a.w/2)-(b.x+b.w/2) : (a.y+a.h/2)-(b.y+b.h/2));
    const first = sorted[0], last = sorted[sorted.length-1];
    const start = axis==="x" ? first.x + first.w/2 : first.y + first.h/2;
    const end = axis==="x" ? last.x + last.w/2 : last.y + last.h/2;
    const step = (end - start) / (sorted.length - 1);
    sorted.forEach((it, i) => {
      if (i === 0 || i === sorted.length-1) return;
      const target = start + step*i;
      const nx = axis==="x" ? target - it.w/2 : it.x;
      const ny = axis==="y" ? target - it.h/2 : it.y;
      setObjPos(it.id, snap(nx), snap(ny));
    });
  };

  // Save
  const handleSave = useCallback(async (silent = false) => {
    if (ctx?.readOnly) { toast.message("Read-only example - save disabled"); return; }
    if (ctx?.onSave) {
      setSaveStatus("saving");
      try {
        await ctx.onSave({ booths, objects: placed, background, canvas: canvasSize, rooms, defaultRoom: ctx.defaultRoom, roomLayoutVersion: ctx.roomLayoutVersion });
        initialSigRef.current = JSON.stringify({ b: booths, p: placed, bg: background, cv: canvasSize });
        setSaveStatus("saved");
        setDirty(new Set());
        if (!silent) toast.success("Layout saved");
      } catch (err) {
        setSaveStatus("dirty");
        toast.error(err instanceof Error ? err.message : "Save failed");
      }
      return;
    }
    // Legacy per-booth patch fallback.
    if (!ctx?.onPatchBooth) { toast.success("Layout saved"); setDirty(new Set()); setSaveStatus("saved"); return; }
    if (!dirty.size) { toast.message("Nothing changed"); return; }
    dirty.forEach(id => {
      const b = booths.find(x=>x.id===id); if (!b) return;
      ctx.onPatchBooth?.(id, { x: b.x, y: b.y, w: b.w, h: b.h, rotation: b.rotation, status: b.status, price: b.price, electric: b.electric, water: b.water, corner: b.corner, premium: b.premium });
    });
    toast.success(`Saved ${dirty.size} change${dirty.size===1?"":"s"}`);
    setDirty(new Set());
    setSaveStatus("saved");
  }, [ctx, booths, placed, background, dirty, canvasSize, rooms]);

  useEffect(() => {
    if (!ctx?.onSave || saveStatus !== "dirty") return;
    const timer = window.setTimeout(() => { void handleSave(true); }, 700);
    return () => window.clearTimeout(timer);
  }, [ctx?.onSave, saveStatus, handleSave]);

  const primaryBooth = primaryId && !primaryId.startsWith("p:") ? booths.find(b=>b.id===primaryId) ?? null : null;
  const primaryPlaced = primaryId && primaryId.startsWith("p:") ? placed.find(p=>p.id===primaryId) ?? null : null;
  const patchPrimary = (patch: Partial<Booth>) => {
    if (!primaryId) return;
    pushHistory();
    setBooths(bs=>bs.map(b=>b.id===primaryId?{...b,...patch}:b));
    setDirty(d=>{const n=new Set(d);n.add(primaryId);return n;});
  };
  const patchPrimaryPlaced = (patch: Partial<PlacedObj>) => {
    if (!primaryId || !primaryId.startsWith("p:")) return;
    pushHistory();
    setPlaced(ps => ps.map(p => p.id === primaryId ? { ...p, ...patch } : p));
  };

  const toolForLibraryItem = (item: string): Tool => {
    const map: Record<string, Tool> = {
      // Rental Options ΓåÆ each creates a Rentable Space (Booth object) with its own renderer + defaults
      "standard booth":"rental_standard",
      "6 foot rental table":"rental_table6",
      "8 foot rental table":"rental_table8",
      "round rental table":"rental_round",
      "food truck space":"rental_foodtruck",
      // Structures (planning objects)
      "building":"building", "stage":"stage", "pavilion":"pavilion", "tent":"tent",
      "ticket booth":"ticket_booth", "info booth":"info_booth",
      // Roads
      "main road":"road", "service road":"service_road", "walkway":"walkway", "emergency lane":"emergency_lane",
      // Furniture (non-rentable)
      "4 foot table":"furn_table4", "6 foot table":"furn_table6", "8 foot table":"furn_table8",
      "round table":"furn_tableRound", "cocktail table":"furn_cocktail", "banquet table":"furn_banquet",
      "folding chair":"furn_folding_chair", "banquet chair":"furn_banquet_chair",
      "ceremony chair":"furn_ceremony_chair", "bar stool":"furn_bar_stool",
      "display table":"furn_display_table", "display rack":"furn_display_rack",
      "display shelf":"furn_display_shelf", "podium":"furn_podium",
      "couch":"furn_couch", "bench":"furn_bench", "picnic table":"furn_picnic",
      // Utilities
      "electrical panel":"electrical", "generator":"generator",
      "water hookup":"water_hookup", "sewer access":"sewer",
      // Landscape
      "oak tree":"oak_tree", "pine tree":"pine_tree", "shrub":"shrub", "flower bed":"flower_bed",
      // Amenities
      "restroom":"restroom", "atm":"atm", "trash station":"trash",
      "door":"door", "double door":"double_door", "ramp":"ramp", "hallway":"hallway", "non-rental area":"area",
    };

    return map[item.toLowerCase()] ?? "rect";
  };

  // Onboard library click -> switch tool
  const onLibraryPick = (item: string) => {
    const tool = toolForLibraryItem(item);
    setActiveTool(tool);
    toast.message(`Click the canvas to place: ${item}`);
  };

  const beginLibraryDrag = (item: string, clientX: number, clientY: number) => {
    setLibraryGhost({ item, x: clientX, y: clientY });
    let lastPoint = { x: clientX, y: clientY };
    const move = (event: PointerEvent) => {
      if (event.clientX || event.clientY) lastPoint = { x: event.clientX, y: event.clientY };
      setLibraryGhost((ghost) => ghost ? { ...ghost, x: lastPoint.x, y: lastPoint.y } : ghost);
    };
    const finish = (event: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      const dropPoint = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : lastPoint;
      setLibraryGhost(null);
      setSheet(null);
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (dropPoint.x < rect.left || dropPoint.x > rect.right || dropPoint.y < rect.top || dropPoint.y > rect.bottom) return;
      const world = clientToWorld(dropPoint.x, dropPoint.y);
      placeObjectAt(toolForLibraryItem(item), world.x, world.y);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };


  const closeSheet = () => setSheet(null);

  const cursorForTool =
    activeTool === "pan" ? "grab" :
    activeTool === "select" ? "default" :
    "crosshair";

  return (
    <div className="flex flex-col w-screen bg-background text-foreground overflow-hidden select-none" style={{fontFamily:"Inter,sans-serif",fontSize:13,height:"100dvh"}}>
      {/* TOP BAR */}
      <header className="h-11 flex items-center gap-0 border-b border-border bg-card shrink-0 px-3 z-30">
        <div className="flex items-center gap-2 pr-3 border-r border-border mr-3 shrink-0">
          <button
            onClick={() => navigate({ to: "/studio" })}
            className="h-7 rounded border border-border bg-background px-2 text-[11px] font-medium text-foreground hover:bg-muted"
            aria-label="Back to dashboard"
          >
            Dashboard
          </button>
          <div className="w-6 h-6 bg-primary rounded flex items-center justify-center shrink-0"><Layers3 size={12} className="text-white"/></div>
          <span className="text-xs font-semibold text-foreground whitespace-nowrap hidden sm:inline">EventScape</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground mr-2 sm:mr-3 min-w-0 overflow-hidden">
          <span className="hidden sm:inline shrink-0">{ctx?.venueName ?? "Untitled Venue"}</span>
          <ChevronRight size={12} className="hidden sm:inline shrink-0"/>
          <span className="text-foreground font-medium truncate">{ctx?.eventName || (workspaceMode === "example" ? "Example Workspace" : "Venue Workspace")}</span>
        </div>
        <div className="hidden md:flex items-center gap-0.5 bg-secondary rounded p-0.5 mr-4 shrink-0">
          {(["design","operations"] as Mode[]).map((m)=>(
            <button key={m} onClick={()=>setMode(m)} className={`px-2.5 py-1 rounded text-[11px] capitalize transition-colors ${mode===m?"bg-card text-foreground shadow-sm":"text-muted-foreground hover:text-foreground"}`}>{m}</button>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-0.5 mr-3 shrink-0">
          <TBtn icon={Undo2} label="Undo (Ctrl+Z)" onClick={undo}/>
          <TBtn icon={Redo2} label="Redo (Ctrl+Shift+Z)" onClick={redo}/>
          <div className="w-px h-4 bg-border mx-1"/>
          <TBtn icon={MapIcon} label="Background (map or image)" onClick={()=>setBgPanelOpen(v=>!v)}/>
        </div>

        <div className="flex-1"/>
        <div className="flex items-center gap-1">
          <div className="hidden sm:flex items-center gap-1.5 bg-input rounded px-2.5 py-1 mr-2">
            <Search size={11} className="text-muted-foreground"/>
            <span className="text-[11px] text-muted-foreground">Search or Ctrl+K</span>
          </div>
          <TBtn icon={Bell} label="Notifications" onClick={()=>toast.message("No new notifications")}/>
          <TBtn icon={Sparkles} label="AI" accent onClick={()=>toast.message("AI panel coming soon")}/>
          <button onClick={() => void handleSave()} className="flex items-center gap-1.5 text-[11px] bg-secondary border border-border text-foreground px-2.5 py-1.5 rounded hover:bg-muted transition-colors shrink-0 min-h-8">
            <Save size={11}/> {saveStatus === "saving" ? "Saving…" : saveStatus === "dirty" ? "Save*" : "Save"}
          </button>
          <button onClick={()=>toast.success("PublishingΓÇª")} className="flex items-center gap-1.5 text-[11px] bg-primary text-primary-foreground px-2.5 py-1.5 rounded hover:opacity-90 shrink-0">
            <Play size={11}/>
            <span className="hidden sm:inline">Publish</span>
          </button>
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center ml-1 shrink-0">
            <span className="text-[10px] font-semibold text-primary">JK</span>
          </div>
        </div>
      </header>

      {rooms.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-card px-2 py-1.5 shrink-0" style={{ scrollbarWidth: "none" }}>
          {rooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => { setActiveRoomId(room.id); setSelectedIds(new Set()); setPrimaryId(null); }}
              className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium min-h-10 ${activeRoomId === room.id ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}
            >
              {room.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setActiveRoomId("all"); setSelectedIds(new Set()); setPrimaryId(null); }}
            className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium min-h-10 ${activeRoomId === "all" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}
          >
            All rooms
          </button>
        </div>
      )}

      {/* BODY */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* Left toolbar */}
        <div className="hidden md:flex w-11 flex-col items-center py-2 gap-0.5 bg-card border-r border-border shrink-0 overflow-y-auto z-20" style={{scrollbarWidth:"none"}}>
          {LEFT_TOOLS.map((t,i)=>(
            <div key={t.id} className="flex flex-col items-center w-full">
              {(i===2||i===6||i===13) && <div className="w-6 h-px bg-border my-1"/>}
              <button title={`${t.label}${t.shortcut?` (${t.shortcut})`:""}`} onClick={()=>setActiveTool(t.id)}
                className={`w-8 h-8 flex items-center justify-center rounded transition-colors ${activeTool===t.id?"bg-primary/20 text-primary":"text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                <t.icon size={15} strokeWidth={1.5}/>
              </button>
            </div>
          ))}
        </div>

        {/* Left sidebar */}
        {(isDesktop || (isTablet && leftOpen)) && (
          <div className="w-56 flex-col bg-card border-r border-border shrink-0 z-20 hidden md:flex">
            <div className="flex overflow-x-auto border-b border-border" style={{scrollbarWidth:"none"}}>
              {LEFT_TABS.map((tab)=>(
                <button key={tab.id} title={tab.label} onClick={()=>setActiveTab(tab.id)}
                  className={`flex items-center justify-center shrink-0 w-10 h-9 transition-colors ${activeTab===tab.id?"text-primary border-b-2 border-primary":"text-muted-foreground hover:text-foreground"}`}>
                  <tab.icon size={14} strokeWidth={1.5}/>
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-hidden">
              {activeTab==="objects" && <ObjectLibrary onPick={onLibraryPick} onHoldDrag={beginLibraryDrag}/>}
              {activeTab==="layers"  && <LayersPanel layers={derivedLayers} onToggle={toggleLayer}/>}
              {activeTab!=="objects" && activeTab!=="layers" && (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground px-4">
                  <Package size={24} strokeWidth={1.5}/>
                  <p className="text-xs text-center capitalize">{LEFT_TABS.find(t=>t.id===activeTab)?.label} panel - coming soon</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CENTER CANVAS */}
        <div ref={canvasWrapRef} className="flex-1 relative overflow-hidden bg-[#F4EFE6] min-w-0">
          {/* Tablet toggles */}
          {isTablet && (
            <>
              <button onClick={()=>setLeftOpen(v=>!v)} className="absolute left-2 top-2 z-20 w-8 h-8 bg-card border border-border rounded flex items-center justify-center shadow-md">
                {leftOpen?<PanelLeftClose size={14} className="text-muted-foreground"/>:<PanelLeftOpen size={14} className="text-muted-foreground"/>}
              </button>
              <button onClick={()=>setRightOpen(v=>!v)} className="absolute right-2 top-2 z-20 w-8 h-8 bg-card border border-border rounded flex items-center justify-center shadow-md">
                {rightOpen?<PanelRightClose size={14} className="text-muted-foreground"/>:<PanelRightOpen size={14} className="text-muted-foreground"/>}
              </button>
            </>
          )}

          {/* Floating alignment bar */}
          {selectedIds.size >= 2 && !isMobile && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 bg-card border border-border rounded-lg shadow-lg px-2 py-1">
              <TBtn icon={AlignLeft} label="Align left" onClick={()=>alignAll((r,g)=>({x:g.x}))}/>
              <TBtn icon={AlignCenter} label="Align center H" onClick={()=>alignAll((r,g)=>({x:g.x+(g.w-r.w)/2}))}/>
              <TBtn icon={AlignRight} label="Align right" onClick={()=>alignAll((r,g)=>({x:g.x+g.w-r.w}))}/>
              <div className="w-px h-4 bg-border mx-1"/>
              <TBtn icon={AlignStartVertical} label="Align top" onClick={()=>alignAll((r,g)=>({y:g.y}))}/>
              <TBtn icon={AlignCenterVertical} label="Align center V" onClick={()=>alignAll((r,g)=>({y:g.y+(g.h-r.h)/2}))}/>
              <TBtn icon={AlignEndVertical} label="Align bottom" onClick={()=>alignAll((r,g)=>({y:g.y+g.h-r.h}))}/>
              <div className="w-px h-4 bg-border mx-1"/>
              <TBtn icon={AlignHorizontalDistributeCenter} label="Distribute H" onClick={()=>distribute("x")}/>
              <TBtn icon={AlignVerticalDistributeCenter} label="Distribute V" onClick={()=>distribute("y")}/>
              <div className="w-px h-4 bg-border mx-1"/>
              <TBtn icon={Copy} label="Duplicate (ΓîÿD)" onClick={duplicateSelection}/>
              <TBtn icon={Trash2} label="Delete" onClick={deleteSelection}/>
              <TBtn icon={X} label="Clear" onClick={()=>{setSelectedIds(new Set()); setPrimaryId(null);}}/>
            </div>
          )}

          {/* Canvas */}
          <div className="absolute inset-0 flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${viewSize.w} ${viewSize.h}`}
              className="w-full h-full"
              style={{cursor: cursorForTool, touchAction: "none"}}
              onPointerDown={(e) => {
                pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (pointersRef.current.size === 2) {
                  const pts = Array.from(pointersRef.current.values());
                  pinchRef.current = {
                    dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
                    zoom,
                    pan: { ...pan },
                    mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
                  };
                  gestureRef.current = { kind: "idle" };
                  return;
                }
                onSvgPointerDown(e);
              }}
              onPointerMove={(e) => {
                if (pointersRef.current.has(e.pointerId)) {
                  pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                }
                if (pointersRef.current.size === 2 && pinchRef.current) {
                  const pts = Array.from(pointersRef.current.values());
                  const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
                  const nextZoom = Math.min(4, Math.max(0.25, pinchRef.current.zoom * (dist / Math.max(1, pinchRef.current.dist))));
                  userMovedViewRef.current = true;
                  setZoom(nextZoom);
                  setPan({
                    x: pinchRef.current.pan.x + (mid.x - pinchRef.current.mid.x),
                    y: pinchRef.current.pan.y + (mid.y - pinchRef.current.mid.y),
                  });
                  return;
                }
                onSvgPointerMove(e);
              }}
              onPointerUp={(e) => {
                pointersRef.current.delete(e.pointerId);
                if (pointersRef.current.size < 2) pinchRef.current = null;
                onSvgPointerUp();
              }}
              onPointerCancel={(e) => {
                pointersRef.current.delete(e.pointerId);
                pinchRef.current = null;
                onSvgPointerUp();
              }}
              onWheel={(e)=>{
                e.preventDefault();
                userMovedViewRef.current = true;
                const delta = -e.deltaY * 0.002;
                setZoom(z => Math.min(4, Math.max(0.25, z * (1 + delta))));
              }}
            >
              <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                <CanvasChrome showGrid={showGrid} worldW={WORLD_W} worldH={WORLD_H}/>
                {background && layerVisible("background") && (() => {
                  const cx = background.x + background.w/2;
                  const cy = background.y + background.h/2;
                  const rot = background.rotation ?? 0;
                  return (
                  <g transform={`rotate(${rot} ${cx} ${cy})`}>
                    <image
                      href={background.url}
                      x={background.x} y={background.y}
                      width={background.w} height={background.h}
                      opacity={background.opacity}
                      preserveAspectRatio="none"
                      pointerEvents={background.locked ? "none" : "auto"}
                      style={{ cursor: background.locked ? "default" : "move" }}
                      onPointerDown={onBgPointerDown}
                    />
                    {bgPanelOpen && !background.locked && (
                      <>
                        <rect x={background.x} y={background.y} width={background.w} height={background.h}
                          fill="none" stroke="#3B82F6" strokeWidth={2/zoom} strokeDasharray={`${6/zoom} ${4/zoom}`} pointerEvents="none"/>
                        {(["nw","ne","sw","se","n","s","e","w"] as const).map(hn => {
                          const hx = hn.includes("w") ? background.x : hn.includes("e") ? background.x+background.w : background.x+background.w/2;
                          const hy = hn.includes("n") ? background.y : hn.includes("s") ? background.y+background.h : background.y+background.h/2;
                          const s = 10/zoom;
                          return <rect key={hn} x={hx-s/2} y={hy-s/2} width={s} height={s}
                            fill="#fff" stroke="#3B82F6" strokeWidth={1.5/zoom}
                            style={{ cursor: hn.length===2 ? `${hn}-resize` : `${hn}-resize` }}
                            onPointerDown={(e)=>onBgHandlePointerDown(e, hn)}/>;
                        })}
                        {/* rotate handle above top edge */}
                        <line x1={cx} y1={background.y} x2={cx} y2={background.y - 22/zoom}
                          stroke="#3B82F6" strokeWidth={1.5/zoom} pointerEvents="none"/>
                        <circle cx={cx} cy={background.y - 22/zoom} r={7/zoom}
                          fill="#fff" stroke="#3B82F6" strokeWidth={1.5/zoom}
                          style={{ cursor: "grab" }}
                          onPointerDown={(e)=>onBgHandlePointerDown(e, "rotate")}/>
                      </>
                    )}
                  </g>
                  );
                })()}


                {rooms.length > 0 && (activeRoomId === "all" ? rooms : rooms.filter((room) => room.id === activeRoomId)).map((room) => {
                  const items = [
                    ...booths.filter((b) => b.roomId === room.id),
                    ...placed.filter((p) => p.roomId === room.id),
                  ];
                  if (!items.length) return null;
                  const minX = Math.min(...items.map((item) => item.x)) - 18;
                  const minY = Math.min(...items.map((item) => item.y)) - 28;
                  const maxX = Math.max(...items.map((item) => item.x + item.w)) + 18;
                  const maxY = Math.max(...items.map((item) => item.y + item.h)) + 18;
                  return (
                    <g key={room.id} pointerEvents="none">
                      <rect x={minX} y={minY} width={maxX-minX} height={maxY-minY} rx={8} fill="#FBF7F0" stroke="#C4B8A5" strokeWidth={1.2}/>
                      <text x={minX+10} y={minY+16} fill="#5C534C" fontSize={12} fontWeight="700" fontFamily="Inter,sans-serif">{room.name}</text>
                    </g>
                  );
                })}
                {placed.filter(p => layerVisible(layerIdForPlaced(p.kind)) && roomVisible(p.roomId)).map(p => (
                  <PlacedObjSVG key={p.id} o={p} isSel={selectedIds.has(p.id)} isDragging={draggingIds.has(p.id)}
                    onPointerDownBody={onPointerDownBoothBody}
                    onPointerDownHandle={onPointerDownHandle}/>
                ))}
                {layerVisible("rentable") && booths.filter(b => roomVisible(b.roomId)).map(b => (
                  <BoothShape key={b.id} booth={b}
                    isSel={selectedIds.has(b.id)}
                    isPrimary={primaryId === b.id}
                    isDragging={draggingIds.has(b.id)}
                    onPointerDownBody={onPointerDownBoothBody}
                    onPointerDownHandle={onPointerDownHandle}/>
                ))}
                {marquee && (
                  <rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h}
                    fill="#3B82F620" stroke="#3B82F6" strokeWidth={1} strokeDasharray="4 3" pointerEvents="none"/>
                )}
              </g>
            </svg>
          </div>

          {/* Empty-state onboarding card */}
          {booths.length === 0 && placed.length === 0 && !background && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div className="pointer-events-auto max-w-md rounded-2xl border border-border/70 bg-card/95 backdrop-blur px-6 py-5 shadow-xl text-center">
                <div className="mb-1 text-xs font-medium uppercase tracking-[0.2em] text-primary">Venue Designer</div>
                <h2 className="text-lg font-semibold text-foreground">This venue is empty</h2>
                <p className="mt-1 text-xs text-muted-foreground">Add objects, import a drawing, or start from a template.</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button onClick={()=>{ setLeftOpen(true); setActiveTab("objects"); }} className="rounded-lg bg-primary text-primary-foreground text-xs font-medium py-2 hover:opacity-90">Add Object</button>
                  <button onClick={()=>setBgPanelOpen(true)} className="rounded-lg bg-secondary border border-border text-foreground text-xs font-medium py-2 hover:bg-muted">Import Drawing</button>
                  <button onClick={()=>toast.message("AI Import - coming soon")} className="rounded-lg bg-secondary border border-border text-foreground text-xs font-medium py-2 hover:bg-muted">AI Import</button>
                  <button onClick={()=>toast.message("Templates - coming soon")} className="rounded-lg bg-secondary border border-border text-foreground text-xs font-medium py-2 hover:bg-muted">Start From Template</button>
                </div>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="absolute bottom-14 md:bottom-10 left-3 z-10 bg-card/85 backdrop-blur-sm border border-border/50 rounded px-2.5 py-1.5">
            <Legend booths={booths}/>
          </div>

          {/* Zoom (mobile floating) */}
          {isMobile && (
            <div className="absolute bottom-14 right-3 z-10 flex flex-col gap-1">
              <button onClick={()=>{ userMovedViewRef.current = true; setZoom(z=>Math.min(4,z+0.25)); }} className="w-10 h-10 bg-card border border-border rounded-lg flex items-center justify-center shadow-md"><ZoomIn size={18}/></button>
              <button onClick={()=>{ userMovedViewRef.current = true; setZoom(z=>Math.max(0.25,z-0.25)); }} className="w-10 h-10 bg-card border border-border rounded-lg flex items-center justify-center shadow-md"><ZoomOut size={18}/></button>
              <button onClick={()=>{ userMovedViewRef.current = false; fitMap(); }} className="w-10 h-10 bg-card border border-border rounded-lg flex items-center justify-center shadow-md text-[10px] font-semibold">Fit</button>
            </div>
          )}

          {/* Tool hint */}
          {activeTool !== "select" && activeTool !== "pan" && (
            <div className="absolute top-2 right-2 z-10 bg-primary/15 text-primary text-[11px] px-2 py-1 rounded border border-primary/30">
              Click canvas to place: {LEFT_TOOLS.find(t=>t.id===activeTool)?.label} - Esc to cancel
            </div>
          )}

          {/* Background panel (map / image) */}
          {bgPanelOpen && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-[360px] bg-card border border-border rounded-lg shadow-xl p-3 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
                  <MapIcon size={13}/> Background
                </div>
                <button onClick={()=>setBgPanelOpen(false)} className="text-muted-foreground hover:text-foreground"><X size={14}/></button>
              </div>

              <div>
                <div className="text-[10px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Satellite from address</div>
                <div className="flex gap-1.5">
                  <input
                    value={bgAddress}
                    onChange={(e)=>setBgAddress(e.target.value)}
                    onKeyDown={(e)=>{ if (e.key==="Enter") onFetchSatellite(); }}
                    placeholder="123 Main St, City, State"
                    className="flex-1 h-8 text-[11px] px-2 rounded border border-border bg-input text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    onClick={onFetchSatellite}
                    disabled={bgLoading}
                    className="h-8 px-2.5 text-[11px] bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50"
                  >{bgLoading ? "ΓÇª" : "Load"}</button>
                </div>
              </div>

              <div className="border-t border-border pt-2">
                <div className="text-[10px] font-medium text-muted-foreground mb-1 uppercase tracking-wide">Upload image / PDF snapshot</div>
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer bg-secondary hover:bg-muted border border-border rounded px-2.5 py-1.5 w-fit">
                  <Upload size={12}/> Choose file
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e)=>{ const f = e.target.files?.[0]; if (f) onUploadImage(f); e.currentTarget.value=""; }}
                  />
                </label>
              </div>

              {background && (
                <div className="border-t border-border pt-2 space-y-2">
                  <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate" title={background.label}>
                    Current: {background.label}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-14">Opacity</span>
                    <input
                      type="range" min={0.1} max={1} step={0.05}
                      value={background.opacity}
                      onChange={(e)=>setBackground(b => b ? {...b, opacity: Number(e.target.value)} : b)}
                      className="flex-1"
                    />
                    <span className="text-[10px] text-muted-foreground w-8 text-right">{Math.round(background.opacity*100)}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-14">Width</span>
                    <input
                      type="range" min={100} max={WORLD_W*2} step={10}
                      value={background.w}
                      onChange={(e)=>{
                        const w = Number(e.target.value);
                        setBackground(b => b ? {...b, w} : b);
                      }}
                      className="flex-1"
                    />
                    <span className="text-[10px] text-muted-foreground w-10 text-right">{Math.round(background.w)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-14">Height</span>
                    <input
                      type="range" min={100} max={WORLD_H*2} step={10}
                      value={background.h}
                      onChange={(e)=>{
                        const h = Number(e.target.value);
                        setBackground(b => b ? {...b, h} : b);
                      }}
                      className="flex-1"
                    />
                    <span className="text-[10px] text-muted-foreground w-10 text-right">{Math.round(background.h)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground w-14">Rotation</span>
                    <input
                      type="range" min={0} max={360} step={1}
                      value={background.rotation ?? 0}
                      onChange={(e)=>{ const r = Number(e.target.value); setBackground(b => b ? {...b, rotation: r} : b); }}
                      className="flex-1"
                    />
                    <input
                      type="number" min={0} max={360}
                      value={Math.round(background.rotation ?? 0)}
                      onChange={(e)=>{ const r = Number(e.target.value); setBackground(b => b ? {...b, rotation: isNaN(r)?0:r} : b); }}
                      className="w-14 h-6 text-[10px] px-1 rounded border border-border bg-input text-foreground text-right"
                    />
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {background.locked ? "Locked - unlock to move, resize, and rotate on canvas" : "Drag image to move - Corner handles resize - Top handle rotates"}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={()=>setBackground(b => b ? {...b, locked: !b.locked} : b)}
                      className="flex-1 h-7 text-[10px] bg-secondary hover:bg-muted border border-border rounded"
                    >{background.locked ? "Unlock" : "Lock"}</button>
                    <button
                      onClick={()=>setBackground(b => b ? {...b, x: (WORLD_W-b.w)/2, y: (WORLD_H-b.h)/2} : b)}
                      className="flex-1 h-7 text-[10px] bg-secondary hover:bg-muted border border-border rounded"
                    >Center</button>
                    <button
                      onClick={()=>{ setBackground(null); try { window.localStorage.removeItem(bgStorageKey); } catch { /* ignore */ } toast.message("Background removed"); }}
                      className="flex-1 h-7 text-[10px] bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/30 rounded flex items-center justify-center gap-1"
                    ><Trash2 size={10}/> Remove</button>
                  </div>

                </div>
              )}

              <div className="border-t border-border pt-2 space-y-2">
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Canvas size</div>
                <div className="flex items-center gap-1.5">
                  <label className="text-[10px] text-muted-foreground w-10">Width</label>
                  <input
                    type="number" min={200} max={20000} step={10}
                    value={canvasSize.w}
                    onChange={(e)=>{ const w = Number(e.target.value); if (!isNaN(w) && w>=200) setCanvasSize(s=>({ ...s, w })); }}
                    className="flex-1 h-7 text-[11px] px-2 rounded border border-border bg-input text-foreground"
                  />
                  <label className="text-[10px] text-muted-foreground w-10 pl-1">Height</label>
                  <input
                    type="number" min={200} max={20000} step={10}
                    value={canvasSize.h}
                    onChange={(e)=>{ const h = Number(e.target.value); if (!isNaN(h) && h>=200) setCanvasSize(s=>({ ...s, h })); }}
                    className="flex-1 h-7 text-[11px] px-2 rounded border border-border bg-input text-foreground"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[
                    { label: "Small", w: 800, h: 500 },
                    { label: "Default", w: DEFAULT_WORLD_W, h: DEFAULT_WORLD_H },
                    { label: "Large", w: 2000, h: 1200 },
                    { label: "Huge", w: 4000, h: 2400 },
                  ].map(p => (
                    <button key={p.label}
                      onClick={()=>setCanvasSize({ w: p.w, h: p.h })}
                      className="flex-1 h-7 text-[10px] bg-secondary hover:bg-muted border border-border rounded"
                    >{p.label}</button>
                  ))}
                </div>
                <div className="text-[10px] text-muted-foreground">World units (feet-ish). Change resizes the workspace stage.</div>
              </div>
            </div>
          )}
        </div>



        {/* RIGHT inspector */}
        {!isMobile && (isDesktop || (isTablet && rightOpen)) && (
          <div className="w-[320px] max-w-[42vw] flex-col bg-card border-l border-border shrink-0 z-20 hidden md:flex overflow-x-hidden">
            <div className="h-9 flex items-center justify-between px-3 border-b border-border shrink-0">
              <span className="text-[11px] font-semibold text-foreground">Inspector</span>
              <SlidersHorizontal size={13} className="text-muted-foreground"/>
            </div>
            <InspectorContent
              booth={primaryBooth}
              booths={booths}
              placed={primaryPlaced}
              count={selectedIds.size}
              onPatch={patchPrimary}
              onPatchPlaced={patchPrimaryPlaced}
              onDelete={deleteSelection}
              onDuplicate={duplicateSelection}
            />
          </div>
        )}
      </div>

      {/* Status bar */}
      <footer className="hidden md:flex h-7 items-center gap-4 px-3 bg-card border-t border-border shrink-0 z-20">
        <div className="flex items-center gap-1">
          <button onClick={()=>setZoom(z=>Math.max(0.25,z-0.1))} className="hover:text-foreground text-muted-foreground"><ZoomOut size={12}/></button>
          <span className="text-[10px] text-muted-foreground w-12 text-center" style={{fontFamily:"JetBrains Mono,monospace"}}>{Math.round(zoom*100)}%</span>
          <button onClick={()=>setZoom(z=>Math.min(4,z+0.1))} className="hover:text-foreground text-muted-foreground"><ZoomIn size={12}/></button>
          <button onClick={()=>{ userMovedViewRef.current = false; fitMap(); }} className="text-[10px] text-muted-foreground hover:text-foreground ml-1">Fit</button>
        </div>
        <div className="w-px h-3 bg-border"/>
        <SToggle label="Grid" active={showGrid} onClick={()=>setShowGrid(v=>!v)} icon={Grid3x3}/>
        <SToggle label="Snap" active={snapEnabled} onClick={()=>setSnapEnabled(v=>!v)} icon={Magnet}/>
        <div className="w-px h-3 bg-border"/>
        {selectedIds.size
          ? <span className="text-[10px] text-primary">{selectedIds.size} selected</span>
          : <span className="text-[10px] text-muted-foreground">{booths.length} booths - {placed.length} objects</span>}
        <div className="flex-1"/>
        <div className="flex items-center gap-1"><Activity size={11} className="text-green-500"/><span className="text-[10px] text-muted-foreground">AI Ready</span></div>
        <div className="flex items-center gap-1"><div className={`w-1.5 h-1.5 rounded-full ${saveStatus==="saving"?"bg-blue-500 animate-pulse":saveStatus==="dirty"?"bg-amber-500":"bg-green-500"}`}/><span className="text-[10px] text-muted-foreground">{saveStatus==="saving"?"Saving...":saveStatus==="dirty"?"Unsaved Changes":"Saved"}</span></div>
      </footer>

      {/* Mobile dock + sheets */}
      <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-card border-t border-border">
        <div className="flex justify-center gap-1 px-4 pt-2">
          {(["design","operations"] as Mode[]).map((m)=>(
            <button key={m} onClick={()=>setMode(m)} className={`flex-1 py-1 rounded text-[10px] capitalize font-medium transition-colors ${mode===m?"bg-primary/20 text-primary":"text-muted-foreground"}`}>{m}</button>
          ))}
        </div>
        <div className="flex items-center justify-around px-2 py-2 pb-safe">
          {([{id:"select",icon:MousePointer2,label:"Select"},{id:"pan",icon:Hand,label:"Pan"},{id:"booth",icon:LayoutGrid,label:"Booth"},{id:"measure",icon:Ruler,label:"Measure"}] as {id:Tool;icon:React.ElementType;label:string}[]).map((t)=>(
            <button key={t.id} onClick={()=>setActiveTool(t.id)} className={`flex flex-col items-center gap-0.5 min-w-[48px] min-h-[48px] justify-center rounded-xl transition-colors ${activeTool===t.id?"bg-primary/15 text-primary":"text-muted-foreground"}`}>
              <t.icon size={20} strokeWidth={1.5}/><span className="text-[9px]">{t.label}</span>
            </button>
          ))}
          <div className="w-px h-8 bg-border mx-1"/>
          <button onClick={()=>setSheet("objects")} className="flex flex-col items-center gap-0.5 min-w-[48px] min-h-[48px] justify-center rounded-xl text-muted-foreground"><Package size={20}/><span className="text-[9px]">Objects</span></button>
          <button onClick={()=>setSheet("layers")} className="flex flex-col items-center gap-0.5 min-w-[48px] min-h-[48px] justify-center rounded-xl text-muted-foreground"><Layers3 size={20}/><span className="text-[9px]">Layers</span></button>
          <button onClick={()=>setSheet("inspector")} className="flex flex-col items-center gap-0.5 min-w-[48px] min-h-[48px] justify-center rounded-xl text-muted-foreground"><SlidersHorizontal size={20}/><span className="text-[9px]">Inspect</span></button>
        </div>
      </div>
      <BottomSheet open={sheet==="objects"} title="Object Library" onClose={closeSheet} hidden={Boolean(libraryGhost)}><ObjectLibrary onPick={(i)=>{onLibraryPick(i); closeSheet();}} onHoldDrag={beginLibraryDrag}/></BottomSheet>
      {libraryGhost && (
        <div className="pointer-events-none fixed z-[80] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary bg-card px-3 py-2 text-xs font-medium text-foreground shadow-lg" style={{ left: libraryGhost.x, top: libraryGhost.y }}>
          {libraryGhost.item}
        </div>
      )}
      <BottomSheet open={sheet==="layers"} title="Layers" onClose={closeSheet}><LayersPanel layers={derivedLayers} onToggle={toggleLayer}/></BottomSheet>
      <BottomSheet open={sheet==="inspector"} title={primaryBooth?`Booth ${primaryBooth.id}`: primaryPlaced ? (primaryPlaced.label || primaryPlaced.kind) : "Inspector"} onClose={closeSheet}>
        <InspectorContent booth={primaryBooth} booths={booths} placed={primaryPlaced} count={selectedIds.size} onPatch={patchPrimary} onPatchPlaced={patchPrimaryPlaced} onDelete={deleteSelection} onDuplicate={duplicateSelection}/>
      </BottomSheet>
    </div>
  );
}
