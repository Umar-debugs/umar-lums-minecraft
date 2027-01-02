import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Grid,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

export type BlueprintShape =
  | 'acad_octagons'
  | 'big_octagon'
  | 'redc_cross'
  | 'sdsb'
  | 'sse_long'
  | 'library_oct'
  | 'new_soe'
  | 'law'
  | 'mosque_qibla'
  | 'm_quad'
  | 'twin_h'
  | 'i_tower'
  | 'female_hostel'
  | 'lums_square'
  | 'utility_rect'
  | 'tennis_courts'
  | 'volleyball_court'
  | 'sports_white'
  | 'cricket_oval'
  | 'turf_field'
  | 'parking'
  | 'gate_pin'
  | 'small_block';

export type BlueprintStatus = 'confirmed' | 'verify' | 'custom';

export interface BlueprintItem {
  id: string;
  code?: string; // Official LUMS O-Week Map code (A–Z)
  label: string;
  shortLabel: string;
  shape: BlueprintShape;
  category: 'academic' | 'hostel' | 'social' | 'sports' | 'entry' | 'new_build' | 'utility';
  x: number;
  z: number;
  w: number;
  d: number;
  rot: number;
  status: BlueprintStatus;
  notes?: string;
}

const STORAGE_KEY = 'lums_masterplan_blueprint_v4';

// Expanded 455m × 400m coordinate frame fitting every landmark A–Z cleanly
const WORLD_MIN_X = -205;
const WORLD_MAX_X = 250;
const WORLD_MIN_Z = -215;
const WORLD_MAX_Z = 185;
const VIEW_W = 1140;
const VIEW_H = 1002;

function worldToSvg(x: number, z: number): [number, number] {
  const sx = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * VIEW_W;
  const sy = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * VIEW_H;
  return [sx, sy];
}

function metersToPxX(m: number): number {
  return (m / (WORLD_MAX_X - WORLD_MIN_X)) * VIEW_W;
}

function metersToPxZ(m: number): number {
  return (m / (WORLD_MAX_Z - WORLD_MIN_Z)) * VIEW_H;
}

const CATEGORY_COLORS: Record<
  BlueprintItem['category'],
  { fill: string; stroke: string; badge: string }
> = {
  academic: { fill: '#b8543d', stroke: '#6c2416', badge: 'Academic' },
  new_build: { fill: '#c45b43', stroke: '#0f766e', badge: 'New Completed Build' },
  hostel: { fill: '#b56e57', stroke: '#5d2e1e', badge: 'Hostel' },
  social: { fill: '#8f6b53', stroke: '#452f20', badge: 'Hub / Dining / Mosque' },
  sports: { fill: '#3f8a5c', stroke: '#1f5434', badge: 'Sports / Ground' },
  entry: { fill: '#7f7a72', stroke: '#423e38', badge: 'Gate / Parking' },
  utility: { fill: '#6c727a', stroke: '#33383e', badge: 'Power / Mgmt / Support' },
};

export const DEFAULT_BLUEPRINT: BlueprintItem[] = [
  // ---- NORTH SPORTS FIELDS (U, V, P, Q, O, S) ----
  {
    id: 'football_ground',
    code: 'U',
    label: 'Football Ground',
    shortLabel: 'Football',
    shape: 'turf_field',
    category: 'sports',
    x: -44,
    z: -182,
    w: 98,
    d: 44,
    rot: 0,
    status: 'confirmed',
    notes: 'Expansive football pitch beyond the north edge of the Cricket Oval.',
  },
  {
    id: 'hockey_ground',
    code: 'V',
    label: 'Hockey Ground',
    shortLabel: 'Hockey',
    shape: 'turf_field',
    category: 'sports',
    x: 78,
    z: -176,
    w: 84,
    d: 42,
    rot: 0,
    status: 'confirmed',
    notes: 'Northeast grass hockey ground east of the Football & Cricket fields.',
  },
  {
    id: 'free_parking',
    code: 'S',
    label: 'Free Car Parking',
    shortLabel: 'Free Parking',
    shape: 'parking',
    category: 'entry',
    x: -124,
    z: -140,
    w: 66,
    d: 26,
    rot: 0,
    status: 'confirmed',
    notes: 'Northern student car parking lot directly above Male Hostels (J).',
  },
  {
    id: 'cricket_ground',
    code: 'P',
    label: 'Cricket Ground (Oval)',
    shortLabel: 'Cricket Oval',
    shape: 'cricket_oval',
    category: 'sports',
    x: -20,
    z: -136,
    w: 96,
    d: 42,
    rot: 0,
    status: 'confirmed',
    notes: 'Full green oval pitch with white boundary rope north of Aquatic Centre (Q).',
  },
  {
    id: 'aquatic_centre',
    code: 'Q',
    label: 'Coca-Cola Aquatic Centre',
    shortLabel: 'Aquatic Ctr',
    shape: 'sports_white',
    category: 'sports',
    x: 24,
    z: -112,
    w: 38,
    d: 26,
    rot: 0,
    status: 'confirmed',
    notes: 'White pyramidal-roof indoor swimming pool right between Cricket Oval (P) & Sports Complex (O).',
  },
  {
    id: 'sports_complex',
    code: 'O',
    label: 'Sports Complex (Gyms)',
    shortLabel: 'Sports Gyms',
    shape: 'big_octagon',
    category: 'sports',
    x: 24,
    z: -74,
    w: 60,
    d: 48,
    rot: 0,
    status: 'confirmed',
    notes: 'Iconic giant octagonal roof with 8 radiating brick wings (gyms & indoor courts).',
  },

  // ---- MALE HOSTELS (J) & COURTS (M, N) ----
  {
    id: 'male_hostels_quad',
    code: 'J',
    label: 'Male Hostels (M1–M4 Quad)',
    shortLabel: 'M1–M4',
    shape: 'm_quad',
    category: 'hostel',
    x: -146,
    z: -74,
    w: 60,
    d: 58,
    rot: 0,
    status: 'confirmed',
    notes: 'Four linked L-shaped brick hostel blocks enclosing a square courtyard lawn.',
  },
  {
    id: 'male_hostels_twin',
    code: 'J',
    label: 'Male Hostels (Twin H-Blocks)',
    shortLabel: 'Male Hostels',
    shape: 'twin_h',
    category: 'hostel',
    x: -146,
    z: -8,
    w: 58,
    d: 46,
    rot: 0,
    status: 'confirmed',
    notes: 'Twin symmetrical H-shaped red-brick male hostel wings south of M1–M4.',
  },
  {
    id: 'male_hostel_tower',
    code: 'J',
    label: 'Male Hostel (I-Block Tower)',
    shortLabel: 'Male Tower',
    shape: 'i_tower',
    category: 'hostel',
    x: -74,
    z: -74,
    w: 32,
    d: 50,
    rot: 0,
    status: 'confirmed',
    notes: 'Tall 5-story brick male hostel beside Tennis Courts (M).',
  },
  {
    id: 'tennis_court',
    code: 'M',
    label: 'Tennis Court',
    shortLabel: 'Tennis',
    shape: 'tennis_courts',
    category: 'sports',
    x: -30,
    z: -78,
    w: 30,
    d: 40,
    rot: 0,
    status: 'confirmed',
    notes: 'Two blue side-by-side tennis courts between Male Tower (J) and Sports Complex (O).',
  },
  {
    id: 'volleyball_court',
    code: 'N',
    label: 'Volleyball Court',
    shortLabel: 'Volleyball',
    shape: 'volleyball_court',
    category: 'sports',
    x: -38,
    z: -36,
    w: 28,
    d: 18,
    rot: 0,
    status: 'confirmed',
    notes: 'Open volleyball court directly southwest of Sports Complex (O) & northwest of REDC (F).',
  },

  // ---- POWER GRID, LUMS SQUARE (H+L+PDC+Khokha+Baradari), SSE (C) ----
  {
    id: 'power_grid',
    label: 'Electricity Grid & Facilities Mgmt',
    shortLabel: 'Power Grid',
    shape: 'utility_rect',
    category: 'utility',
    x: -66,
    z: -6,
    w: 36,
    d: 44,
    rot: 0,
    status: 'confirmed',
    notes: 'Central campus electricity grid station & facilities/management block west of REDC.',
  },
  {
    id: 'sse',
    code: 'C',
    label: 'Syed Babar Ali School of Science & Engineering (SBASSE)',
    shortLabel: 'SSE',
    shape: 'sse_long',
    category: 'academic',
    x: -156,
    z: 82,
    w: 38,
    d: 92,
    rot: 0,
    status: 'confirmed',
    notes: 'Monumental science complex along west edge; cream-limestone colonnade faces East across lawn.',
  },
  {
    id: 'lums_square',
    code: 'H/L',
    label: 'LUMS Square (EDC · PDC · Khokha · Baradari · Super Store/ATM)',
    shortLabel: 'LUMS Square',
    shape: 'lums_square',
    category: 'social',
    x: -70,
    z: 80,
    w: 44,
    d: 82,
    rot: 0,
    status: 'confirmed',
    notes: 'Large unified student hub containing EDC (H) at north, PDC/Khokha/Baradari courtyards in center, and Super Store/ATM (L) at south.',
  },

  // ---- CENTRAL ACADEMIC SPINE (F, B, D) ----
  {
    id: 'redc',
    code: 'F',
    label: 'Rausing Executive Development Centre (REDC)',
    shortLabel: 'REDC',
    shape: 'redc_cross',
    category: 'academic',
    x: 24,
    z: 2,
    w: 74,
    d: 42,
    rot: 0,
    status: 'confirmed',
    notes: 'Cross-shaped executive centre with wide E-W brick wings and octagonal north pavilion.',
  },
  {
    id: 'academic_block',
    code: 'B',
    label: 'Mushtaq Ahmad Gurmani HSS / VC Office (Academic Block)',
    shortLabel: 'Acad Block',
    shape: 'acad_octagons',
    category: 'academic',
    x: 24,
    z: 80,
    w: 82,
    d: 72,
    rot: 0,
    status: 'confirmed',
    notes: 'Iconic Habib Fida Ali octagonal courtyard cluster with central lantern, 4 cardinal wings & diagonal solar bays.',
  },
  {
    id: 'sahsol',
    code: 'D',
    label: 'Shaikh Ahmad Hassan School of Law (SAHSOL)',
    shortLabel: 'SAHSOL',
    shape: 'law',
    category: 'academic',
    x: 52,
    z: 148,
    w: 74,
    d: 24,
    rot: 0,
    status: 'confirmed',
    notes: 'Modern rectilinear red-brick law block south across the road from Academic Block (B), beside Out Gate (Z).',
  },

  // ---- EAST ACADEMIC & MOSQUE BELT (A, I, G/E, New SoE) ----
  {
    id: 'sdsb',
    code: 'A',
    label: 'Suleman Dawood School of Business (SDSB)',
    shortLabel: 'SDSB',
    shape: 'sdsb',
    category: 'academic',
    x: 112,
    z: -74,
    w: 58,
    d: 36,
    rot: 0,
    status: 'confirmed',
    notes: '4-story solar-roofed red-brick complex with front curved central tower facing South toward Mosque lawn.',
  },
  {
    id: 'mosque',
    code: 'I',
    label: 'Mosque (Masjid-e-LUMS)',
    shortLabel: 'Mosque',
    shape: 'mosque_qibla',
    category: 'social',
    x: 112,
    z: -4,
    w: 40,
    d: 26,
    rot: 20,
    status: 'confirmed',
    notes: 'Angled toward Qibla with central white dome & twin slender minarets.',
  },
  {
    id: 'library_soe',
    code: 'G/E',
    label: 'Gad & Birgit Rausing Library & School of Education',
    shortLabel: 'Library / SoE',
    shape: 'library_oct',
    category: 'academic',
    x: 108,
    z: 66,
    w: 42,
    d: 38,
    rot: 0,
    status: 'confirmed',
    notes: 'Compact octagonal ivy-draped tower with 4 porthole windows (G: Library) shared with Syed Ahsan Ali & Syed Maratib Ali School of Education (E).',
  },
  {
    id: 'new_soe_ext',
    label: 'New School of Education / Library Extension (Finished)',
    shortLabel: 'New SoE / Lib',
    shape: 'new_soe',
    category: 'new_build',
    x: 108,
    z: 106,
    w: 44,
    d: 32,
    rot: 0,
    status: 'confirmed',
    notes: 'Completed furnished modern building from your last two renders: stepped terracotta roof, skylight box, green rooftop terrace, glass curtain walls & angled atrium.',
  },

  // ---- FEMALE HOSTELS (K), VC HOUSE (W), DAYCARE (X) ----
  {
    id: 'female_hostel_1',
    code: 'K',
    label: 'Female Hostels (North Wing)',
    shortLabel: 'F-Hostels (K)',
    shape: 'female_hostel',
    category: 'hostel',
    x: 164,
    z: 70,
    w: 36,
    d: 48,
    rot: 0,
    status: 'confirmed',
    notes: 'Linked red-brick residential courtyard complex east of Library/SoE (G/E).',
  },
  {
    id: 'female_hostel_2',
    code: 'K',
    label: 'Female Hostels (South Wing)',
    shortLabel: 'F-Hostels (K)',
    shape: 'female_hostel',
    category: 'hostel',
    x: 136,
    z: 146,
    w: 58,
    d: 26,
    rot: 0,
    status: 'confirmed',
    notes: 'Female residential blocks running along the southeast boundary east of SAHSOL (D).',
  },
  {
    id: 'female_hostel_3',
    code: 'K',
    label: 'Female Hostels (East Wing)',
    shortLabel: 'F-Hostels (K)',
    shape: 'female_hostel',
    category: 'hostel',
    x: 214,
    z: 102,
    w: 38,
    d: 46,
    rot: 0,
    status: 'confirmed',
    notes: 'Far-east female hostel quad east of VC House.',
  },
  {
    id: 'vc_house',
    code: 'W',
    label: 'VC House',
    shortLabel: 'VC House',
    shape: 'small_block',
    category: 'social',
    x: 198,
    z: 54,
    w: 24,
    d: 18,
    rot: 0,
    status: 'confirmed',
    notes: 'Vice Chancellor residence nestled in green lawn between the Female Hostels (K).',
  },
  {
    id: 'daycare',
    code: 'X',
    label: 'Daycare Centre',
    shortLabel: 'Daycare',
    shape: 'small_block',
    category: 'utility',
    x: 204,
    z: -12,
    w: 26,
    d: 20,
    rot: 0,
    status: 'confirmed',
    notes: 'Campus daycare building on the far eastern edge north of VC House (W).',
  },

  // ---- SOUTH ENTRANCES & PARKING (R, T, Y, Z) ----
  {
    id: 'vigilance_office',
    code: 'R',
    label: 'Vigilance Office',
    shortLabel: 'Vigilance',
    shape: 'small_block',
    category: 'utility',
    x: -168,
    z: 152,
    w: 22,
    d: 16,
    rot: 0,
    status: 'confirmed',
    notes: 'Campus security & vigilance office right beside In Gate (Y).',
  },
  {
    id: 'visitor_parking',
    code: 'T',
    label: 'Visitor Parking',
    shortLabel: 'Visitor Park',
    shape: 'parking',
    category: 'entry',
    x: -120,
    z: 144,
    w: 56,
    d: 20,
    rot: 0,
    status: 'confirmed',
    notes: 'Visitor parking lot immediately inside In Gate (Y) south of SSE & LUMS Square.',
  },
  {
    id: 'in_gate',
    code: 'Y',
    label: 'In Gate (Main Entry)',
    shortLabel: 'In Gate',
    shape: 'gate_pin',
    category: 'entry',
    x: -138,
    z: 168,
    w: 26,
    d: 14,
    rot: 0,
    status: 'confirmed',
    notes: 'Primary campus entry gate at southwest corner beside Vigilance Office (R) & Visitor Parking (T).',
  },
  {
    id: 'out_gate',
    code: 'Z',
    label: 'Out Gate (Main Exit)',
    shortLabel: 'Out Gate',
    shape: 'gate_pin',
    category: 'entry',
    x: -10,
    z: 168,
    w: 26,
    d: 14,
    rot: 0,
    status: 'confirmed',
    notes: 'Main campus exit gate directly south-west of SAHSOL (D) and south of Academic Block (B).',
  },
];

function loadBlueprint(): BlueprintItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BLUEPRINT;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_BLUEPRINT;
  } catch {
    return DEFAULT_BLUEPRINT;
  }
}

interface MasterplanEditorProps {
  open: boolean;
  onClose: () => void;
}

export function MasterplanEditor({ open, onClose }: MasterplanEditorProps) {
  const [items, setItems] = useState<BlueprintItem[]>(loadBlueprint);
  const [selectedId, setSelectedId] = useState<string>('');
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [snapGrid, setSnapGrid] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showCoords, setShowCoords] = useState(false);
  const [copied, setCopied] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    id: string;
    startWorldX: number;
    startWorldZ: number;
    origX: number;
    origZ: number;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const clientToWorld = useCallback((clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const ctm = svg.getScreenCTM();
    if (!ctm) return [0, 0];
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    const nx = local.x / VIEW_W;
    const ny = local.y / VIEW_H;
    return [
      WORLD_MIN_X + nx * (WORLD_MAX_X - WORLD_MIN_X),
      WORLD_MIN_Z + ny * (WORLD_MAX_Z - WORLD_MIN_Z),
    ];
  }, []);

  const handlePointerDownItem = (e: React.PointerEvent, item: BlueprintItem) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setSelectedId(item.id);
    const [wx, wz] = clientToWorld(e.clientX, e.clientY);
    dragRef.current = {
      id: item.id,
      startWorldX: wx,
      startWorldZ: wz,
      origX: item.x,
      origZ: item.z,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const [wx, wz] = clientToWorld(e.clientX, e.clientY);
    let nextX = d.origX + (wx - d.startWorldX);
    let nextZ = d.origZ + (wz - d.startWorldZ);
    if (snapGrid) {
      nextX = Math.round(nextX / 2) * 2;
      nextZ = Math.round(nextZ / 2) * 2;
    }
    nextX = Math.max(WORLD_MIN_X + 12, Math.min(WORLD_MAX_X - 12, Math.round(nextX)));
    nextZ = Math.max(WORLD_MIN_Z + 12, Math.min(WORLD_MAX_Z - 12, Math.round(nextZ)));
    setItems((prev) =>
      prev.map((it) => (it.id === d.id ? { ...it, x: nextX, z: nextZ } : it)),
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const updateSelected = (patch: Partial<BlueprintItem>) => {
    if (!selectedId) return;
    setItems((prev) => prev.map((it) => (it.id === selectedId ? { ...it, ...patch } : it)));
  };

  const handleAddSpot = () => {
    const id = `custom_${Date.now()}`;
    const newItem: BlueprintItem = {
      id,
      label: 'New Campus Spot',
      shortLabel: 'New Spot',
      shape: 'small_block',
      category: 'social',
      x: 0,
      z: 30,
      w: 22,
      d: 18,
      rot: 0,
      status: 'custom',
      notes: 'Describe what this spot is.',
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedId(id);
    setInspectorOpen(true);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setItems((prev) => {
      const next = prev.filter((i) => i.id !== selectedId);
      setSelectedId(next[0]?.id ?? '');
      return next;
    });
    setInspectorOpen(false);
  };

  const handleReset = () => {
    setItems(DEFAULT_BLUEPRINT);
    setSelectedId('');
    setInspectorOpen(false);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handleCopyLayout = async () => {
    const compact = items.map((i) => ({
      id: i.id,
      ...(i.code ? { code: i.code } : {}),
      label: i.label,
      x: i.x,
      z: i.z,
      w: i.w,
      d: i.d,
      rot: i.rot,
      ...(i.notes ? { notes: i.notes } : {}),
    }));
    const text = `Approved LUMS Official A–Z 2D Blueprint (meters):\n\`\`\`json\n${JSON.stringify(
      compact,
      null,
      2,
    )}\n\`\`\``;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // clipboard blocked
    }
  };

  if (!open) return null;

  // Helpers for exact road coordinates
  const [rxWest] = worldToSvg(-106, 0);
  const [rxEast] = worldToSvg(78, 0);
  const [rxFarEast] = worldToSvg(178, 0);
  const [rxSpine] = worldToSvg(-32, 0);
  const [, rzUpper] = worldToSvg(0, -44);
  const [, rzCentral] = worldToSvg(0, 32);
  const [, rzSouth] = worldToSvg(0, 128);
  const [acadX] = worldToSvg(24, 0);
  const [inGateX, inGateY] = worldToSvg(-138, 168);
  const [outGateX, outGateY] = worldToSvg(-10, 168);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1b1916] text-stone-100">
      {/* Compact Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stone-700/80 bg-[#23201c] px-3 py-2">
        <div className="min-w-0">
          <h1 className="font-display truncate text-sm font-bold tracking-tight text-amber-50 sm:text-base">
            LUMS Official A–Z Blueprint + New SoE / Library Ext.
            <span className="ml-2 text-[11px] font-normal text-emerald-400">
              {items.length} mapped landmarks
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={() => setShowRoads((v) => !v)}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
              showRoads
                ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                : 'border-stone-700 bg-stone-800 text-stone-300'
            }`}
          >
            Roads
          </button>
          <button
            onClick={() => setSnapGrid((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
              snapGrid
                ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                : 'border-stone-700 bg-stone-800 text-stone-300'
            }`}
          >
            <Grid className="h-3 w-3" />
            Snap
          </button>
          <button
            onClick={() => setShowCoords((v) => !v)}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
              showCoords
                ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                : 'border-stone-700 bg-stone-800 text-stone-300'
            }`}
          >
            Coords
          </button>
          <button
            onClick={handleAddSpot}
            className="flex items-center gap-1 rounded-md border border-stone-600 bg-stone-800 px-2 py-1 text-[11px] font-medium text-stone-100 hover:bg-stone-700 whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
          <button
            onClick={() => setInspectorOpen((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
              inspectorOpen
                ? 'border-sky-400/80 bg-sky-700/30 text-sky-100'
                : 'border-stone-600 bg-stone-800 text-stone-100 hover:bg-stone-700'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Edit
          </button>
          <button
            onClick={handleReset}
            className="flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2 py-1 text-[11px] font-medium text-stone-300 hover:bg-stone-800"
            title="Reset to official A–Z map"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <button
            onClick={handleCopyLayout}
            className="flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 whitespace-nowrap"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1 rounded-md bg-[#B44332] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#993627] whitespace-nowrap"
          >
            <Eye className="h-3 w-3" />
            3D View
          </button>
        </div>
      </header>

      {/* Main Drafting Canvas */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div
          className="flex min-h-0 flex-1 flex-col items-center justify-center bg-[#2a2621] p-2 sm:p-3"
          onClick={() => setInspectorOpen(false)}
        >
          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              preserveAspectRatio="xMidYMid meet"
              className="aspect-[1140/1002] h-auto max-h-full w-auto max-w-full select-none rounded-xl border-2 border-[#c7baa2] bg-[#d8e3c4] shadow-2xl touch-none"
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <defs>
                <pattern id="gridMinor4" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#c5d4ae" strokeWidth="0.8" />
                </pattern>
                <pattern id="gridMajor4" width="150" height="150" patternUnits="userSpaceOnUse">
                  <rect width="150" height="150" fill="url(#gridMinor4)" />
                  <path d="M 150 0 L 0 0 0 150" fill="none" stroke="#aec193" strokeWidth="1.3" />
                </pattern>
              </defs>

              <rect width={VIEW_W} height={VIEW_H} fill="url(#gridMajor4)" />

              {/* Prominent Green Campus Lawns */}
              <rect x={rxSpine + 12} y={rzUpper + 10} width={rxEast - rxSpine - 22} height={rzCentral - rzUpper - 20} rx="12" fill="#bad296" opacity="0.62" />
              <rect x={rxEast + 12} y={rzUpper + 10} width={rxFarEast - rxEast - 22} height={rzCentral - rzUpper - 20} rx="12" fill="#bad296" opacity="0.62" />
              <rect x="165" y={rzCentral + 14} width={rxWest - 180} height={rzSouth - rzCentral - 24} rx="10" fill="#bad296" opacity="0.6" />

              {/* Authentic LUMS Road & Pedestrian Network */}
              {showRoads && (
                <g>
                  {/* West North-South Road (past M-Hostels, SSE, LUMS Square) */}
                  <line x1={rxWest} y1="185" x2={rxWest} y2={rzSouth + 45} stroke="#747068" strokeWidth="17" />
                  <line x1={rxWest} y1="185" x2={rxWest} y2={rzSouth + 45} stroke="#ece7dd" strokeWidth="1.2" strokeDasharray="8 8" opacity="0.7" />

                  {/* East North-South Road (past SDSB, Mosque, Library/SoE, New Ext) */}
                  <line x1={rxEast} y1="190" x2={rxEast} y2={rzSouth} stroke="#747068" strokeWidth="17" />
                  <line x1={rxEast} y1="190" x2={rxEast} y2={rzSouth} stroke="#ece7dd" strokeWidth="1.2" strokeDasharray="8 8" opacity="0.7" />

                  {/* Far-East Residential Road (past Female Hostels, VC House, Daycare) */}
                  <line x1={rxFarEast} y1="220" x2={rxFarEast} y2="850" stroke="#7c7870" strokeWidth="12" />

                  {/* Upper East-West Road (south of Sports/SDSB) */}
                  <line x1={rxWest} y1={rzUpper} x2={rxFarEast} y2={rzUpper} stroke="#837e76" strokeWidth="13" />

                  {/* Grand Central East-West Avenue (SSE -> REDC/Acad -> Mosque/Library) */}
                  <line x1={165} y1={rzCentral} x2={rxFarEast} y2={rzCentral} stroke="#747068" strokeWidth="18" />
                  <line x1={165} y1={rzCentral} x2={rxFarEast} y2={rzCentral} stroke="#ece7dd" strokeWidth="1.2" strokeDasharray="8 8" opacity="0.72" />

                  {/* Shaded brick pedestrian spine (between LUMS Square & Academic Block) */}
                  <line x1={rxSpine} y1={rzUpper} x2={rxSpine} y2={rzSouth} stroke="#c88d74" strokeWidth="9" opacity="0.85" />

                  {/* South Main Road connecting In Gate (Y) -> Out Gate (Z) -> SAHSOL -> F-Hostels */}
                  <line x1={40} y1={rzSouth} x2={980} y2={rzSouth} stroke="#747068" strokeWidth="18" />
                  <line x1={40} y1={rzSouth} x2={980} y2={rzSouth} stroke="#ece7dd" strokeWidth="1.2" strokeDasharray="8 8" opacity="0.72" />

                  {/* Entry / Exit Gate Driveways */}
                  <line x1={inGateX} y1={rzSouth} x2={inGateX} y2={inGateY + 30} stroke="#6b6760" strokeWidth="22" />
                  <line x1={outGateX} y1={rzSouth} x2={outGateX} y2={outGateY + 30} stroke="#6b6760" strokeWidth="22" />

                  {/* Academic Block South Cul-de-Sac Drop-Off */}
                  <path
                    d={`M ${acadX - 42} ${rzSouth} Q ${acadX - 42} ${rzSouth - 34} ${acadX} ${rzSouth - 34} Q ${acadX + 42} ${rzSouth - 34} ${acadX + 42} ${rzSouth}`}
                    fill="#747068"
                  />
                  <ellipse cx={acadX} cy={rzSouth - 14} rx="24" ry="10" fill="#bad296" />

                  {/* Brick walkway linking Academic Block -> New SoE / Library Ext -> Library */}
                  <path
                    d={`M ${acadX + 106} ${rzCentral + 135} L ${rxEast + 38} ${rzCentral + 135} L ${rxEast + 38} ${rzCentral + 176}`}
                    fill="none"
                    stroke="#c88d74"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* All Official A–Z Landmarks + New SoE / Library Ext */}
              {items.map((item) => {
                const [cx, cy] = worldToSvg(item.x, item.z);
                const pw = metersToPxX(item.w);
                const pd = metersToPxZ(item.d);
                const colors = CATEGORY_COLORS[item.category];
                const isSelected = item.id === selectedId;
                const isNewBuild = item.category === 'new_build';

                return (
                  <g
                    key={item.id}
                    transform={`translate(${cx}, ${cy}) rotate(${item.rot})`}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => handlePointerDownItem(e, item)}
                    className="cursor-grab active:cursor-grabbing"
                  >
                    {isSelected && (
                      <rect
                        x={-pw / 2 - 7}
                        y={-pd / 2 - 7}
                        width={pw + 14}
                        height={pd + 14}
                        rx="9"
                        fill="none"
                        stroke="#1d4ed8"
                        strokeWidth="3.2"
                        strokeDasharray="6 4"
                      />
                    )}

                    {renderShape(item.shape, pw, pd, colors.fill, colors.stroke)}

                    {/* Clean Upright Label with Official Map Letter Badge */}
                    <g transform={`rotate(${-item.rot})`}>
                      <rect
                        x={-Math.max(32, item.shortLabel.length * 3.6 + (item.code ? 18 : 10))}
                        y={-10}
                        width={Math.max(64, item.shortLabel.length * 7.2 + (item.code ? 36 : 20))}
                        height={20}
                        rx="4"
                        fill={isNewBuild ? '#0f766e' : '#1c1917'}
                        fillOpacity="0.89"
                        stroke={isNewBuild ? '#5eead4' : '#f5f5f4'}
                        strokeWidth={isSelected ? '2' : '0.8'}
                      />
                      {item.code && (
                        <>
                          <circle
                            cx={-Math.max(32, item.shortLabel.length * 3.6 + 18) + 11}
                            cy="0"
                            r="7.5"
                            fill="#b44332"
                            stroke="#fff"
                            strokeWidth="1"
                          />
                          <text
                            x={-Math.max(32, item.shortLabel.length * 3.6 + 18) + 11}
                            y="3"
                            textAnchor="middle"
                            fontSize="8"
                            fontWeight="800"
                            fill="#fff"
                          >
                            {item.code.split('/')[0]}
                          </text>
                        </>
                      )}
                      <text
                        x={item.code ? 7 : 0}
                        y="3.5"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill={isNewBuild ? '#ccfbf1' : '#fafaf9'}
                        fontFamily="Inter, system-ui, sans-serif"
                      >
                        {item.shortLabel}
                      </text>
                      {showCoords && (
                        <text
                          x="0"
                          y="20"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill="#1c1917"
                        >
                          ({item.x}, {item.z})
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}

              {/* Legend */}
              <g transform={`translate(20, ${VIEW_H - 42})`}>
                <rect width="468" height="28" rx="6" fill="#f4efe4" fillOpacity="0.93" stroke="#8a857b" strokeWidth="1" />
                <circle cx="14" cy="14" r="5" fill="#b8543d" />
                <text x="23" y="17.5" fontSize="9.5" fontWeight="700" fill="#292524">Academic</text>
                <circle cx="84" cy="14" r="5" fill="#b56e57" />
                <text x="93" y="17.5" fontSize="9.5" fontWeight="700" fill="#292524">Hostels (J/K)</text>
                <circle cx="170" cy="14" r="5" fill="#3f8a5c" />
                <text x="179" y="17.5" fontSize="9.5" fontWeight="700" fill="#292524">Sports (M–Q, U–V)</text>
                <circle cx="282" cy="14" r="5" fill="#0f766e" />
                <text x="291" y="17.5" fontSize="9.5" fontWeight="700" fill="#0f766e">New SoE / Lib Ext (Finished)</text>
              </g>
            </svg>
          </div>
          <div className="mt-1.5 flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] text-stone-400">
            <span>Synced to official LUMS O-Week map (A–Z) + Completed New SoE/Library Ext.</span>
            <span>·</span>
            <span>Drag to fine-tune · Tap <strong className="text-stone-200">Edit</strong> to tweak · Tap <strong className="text-emerald-400">Copy</strong> when approved</span>
          </div>
        </div>

        {/* Slide-Over Spot Inspector Drawer */}
        {inspectorOpen && (
          <aside className="absolute right-0 top-0 z-20 flex h-full w-[min(310px,90vw)] flex-col border-l border-stone-700 bg-[#23201c]/98 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                Spot Editor
              </span>
              <button
                onClick={() => setInspectorOpen(false)}
                className="rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selected ? (
              <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-stone-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      {selected.code ? `Map ${selected.code} · ` : ''}
                      {CATEGORY_COLORS[selected.category].badge}
                    </span>
                    <h2 className="mt-1 text-sm font-bold text-white">{selected.label}</h2>
                  </div>
                  <button
                    onClick={handleDeleteSelected}
                    className="rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-stone-400">
                    Full Name
                    <input
                      value={selected.label}
                      onChange={(e) => updateSelected({ label: e.target.value })}
                      className="mt-1 w-full rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-stone-400">
                    Map Label
                    <input
                      value={selected.shortLabel}
                      maxLength={16}
                      onChange={(e) => updateSelected({ shortLabel: e.target.value })}
                      className="mt-1 w-full rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-medium text-stone-400">
                    X (m)
                    <input
                      type="number"
                      value={selected.x}
                      onChange={(e) => updateSelected({ x: Number(e.target.value) || 0 })}
                      className="mt-1 w-full rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-amber-500"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-stone-400">
                    Z (m)
                    <input
                      type="number"
                      value={selected.z}
                      onChange={(e) => updateSelected({ z: Number(e.target.value) || 0 })}
                      className="mt-1 w-full rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs font-mono text-white outline-none focus:border-amber-500"
                    />
                  </label>
                </div>

                <div className="grid gap-2">
                  <label className="text-[11px] font-medium text-stone-400">
                    Width: <span className="font-mono text-stone-200">{selected.w} m</span>
                    <input
                      type="range"
                      min="10"
                      max="115"
                      value={selected.w}
                      onChange={(e) => updateSelected({ w: Number(e.target.value) })}
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-stone-400">
                    Depth: <span className="font-mono text-stone-200">{selected.d} m</span>
                    <input
                      type="range"
                      min="10"
                      max="115"
                      value={selected.d}
                      onChange={(e) => updateSelected({ d: Number(e.target.value) })}
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-stone-400">
                    <span>Rotation: {selected.rot}°</span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => updateSelected({ rot: (selected.rot - 15 + 360) % 360 })}
                        className="rounded border border-stone-700 bg-stone-800 px-2 py-0.5 text-[10px] text-stone-200"
                      >
                        -15°
                      </button>
                      <button
                        onClick={() => updateSelected({ rot: (selected.rot + 15) % 360 })}
                        className="flex items-center gap-0.5 rounded border border-stone-700 bg-stone-800 px-2 py-0.5 text-[10px] text-stone-200"
                      >
                        <RotateCw className="h-3 w-3" /> +15°
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={selected.rot > 180 ? selected.rot - 360 : selected.rot}
                    onChange={(e) => updateSelected({ rot: Number(e.target.value) })}
                    className="mt-1.5 w-full accent-amber-500"
                  />
                </div>

                <label className="text-[11px] font-medium text-stone-400">
                  Notes for 3D Rebuild
                  <textarea
                    rows={3}
                    value={selected.notes ?? ''}
                    onChange={(e) => updateSelected({ notes: e.target.value })}
                    className="mt-1 w-full resize-none rounded-md border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500"
                  />
                </label>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-stone-400">
                <p>Click any landmark (A–Z) on the map to adjust its position, size, rotation, or notes.</p>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function renderShape(
  shape: BlueprintShape,
  pw: number,
  pd: number,
  fill: string,
  stroke: string,
) {
  const sw = 1.6;
  switch (shape) {
    case 'acad_octagons': {
      const rOuter = Math.min(pw, pd) * 0.42;
      const rInner = Math.min(pw, pd) * 0.17;
      const octPts = (rad: number) =>
        Array.from({ length: 8 }, (_, i) => {
          const a = Math.PI / 8 + (i * Math.PI) / 4;
          return `${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)}`;
        }).join(' ');
      return (
        <g>
          <rect x={-pw * 0.2} y={-pd * 0.48} width={pw * 0.4} height={pd * 0.96} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.48} y={-pd * 0.2} width={pw * 0.96} height={pd * 0.4} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          <polygon points={octPts(rOuter)} fill={fill} stroke={stroke} strokeWidth={sw} />
          <polygon points={octPts(rInner)} fill="#d6c6af" stroke={stroke} strokeWidth="1.5" />
        </g>
      );
    }
    case 'big_octagon': {
      const rx = pw * 0.36;
      const ry = pd * 0.38;
      const octPts = Array.from({ length: 8 }, (_, i) => {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        return `${(Math.cos(a) * rx).toFixed(1)},${(Math.sin(a) * ry).toFixed(1)}`;
      }).join(' ');
      return (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={-9} y={-pd * 0.52} width={18} height={pd * 0.25} rx="2" fill="#a89e93" stroke={stroke} strokeWidth="1.2" transform={`rotate(${i * 45})`} />
          ))}
          <polygon points={octPts} fill="#adb4b8" stroke={stroke} strokeWidth={sw} />
        </g>
      );
    }
    case 'redc_cross': {
      const oct = Array.from({ length: 8 }, (_, i) => {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        return `${(Math.cos(a) * 18).toFixed(1)},${(-pd * 0.26 + Math.sin(a) * 16).toFixed(1)}`;
      }).join(' ');
      return (
        <g>
          <rect x={-pw * 0.5} y={pd * 0.04} width={pw} height={pd * 0.32} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-15} y={-pd * 0.12} width={30} height={pd * 0.62} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <polygon points={oct} fill="#8a7c70" stroke={stroke} strokeWidth={sw} />
        </g>
      );
    }
    case 'sdsb':
      return (
        <g>
          <rect x={-pw / 2} y={-pd * 0.44} width={pw} height={pd * 0.8} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          {[-0.32, -0.06, 0.18].map((fy, i) => (
            <rect key={i} x={-pw * 0.42} y={pd * fy} width={pw * 0.84} height="6" rx="1" fill="#2c3742" />
          ))}
          <path d={`M -16 ${pd * 0.34} Q 0 ${pd * 0.62} 16 ${pd * 0.34} Z`} fill="#9b3d2b" stroke={stroke} strokeWidth={1.4} />
        </g>
      );
    case 'mosque_qibla':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill="#cfc7ba" stroke="#0f766e" strokeWidth={1.8} />
          <circle cx={pw * 0.14} cy="0" r={pd * 0.28} fill="#f8fafc" stroke="#0f766e" strokeWidth="1.6" />
          <circle cx={-pw * 0.36} cy={-pd * 0.3} r="4" fill="#fff" stroke="#0f766e" strokeWidth="1.3" />
          <circle cx={pw * 0.36} cy={-pd * 0.3} r="4" fill="#fff" stroke="#0f766e" strokeWidth="1.3" />
        </g>
      );
    case 'library_oct': {
      const rx = pw * 0.48;
      const ry = pd * 0.48;
      const pts = Array.from({ length: 8 }, (_, i) => {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        return `${(Math.cos(a) * rx).toFixed(1)},${(Math.sin(a) * ry).toFixed(1)}`;
      }).join(' ');
      return (
        <g>
          <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={sw} />
          <polygon
            points={Array.from({ length: 8 }, (_, i) => {
              const a = Math.PI / 8 + (i * Math.PI) / 4;
              return `${(Math.cos(a) * rx * 0.72).toFixed(1)},${(Math.sin(a) * ry * 0.72).toFixed(1)}`;
            }).join(' ')}
            fill="#d9d5cc"
            stroke={stroke}
            strokeWidth="1"
          />
        </g>
      );
    }
    case 'new_soe':
      return (
        <g>
          <path
            d={`M ${-pw * 0.48} ${-pd * 0.45} L ${pw * 0.48} ${-pd * 0.45} L ${pw * 0.48} ${pd * 0.36} L ${pw * 0.12} ${pd * 0.48} L ${-pw * 0.48} ${pd * 0.3} Z`}
            fill="#c26852"
            stroke="#0f766e"
            strokeWidth="2.4"
          />
          <rect x={-pw * 0.12} y={-pd * 0.28} width={pw * 0.36} height={pd * 0.22} rx="2" fill="#e7e0d2" stroke="#0f766e" strokeWidth="1.2" />
          <polygon
            points={`${-pw * 0.42},${pd * 0.02} ${-pw * 0.06},${pd * 0.08} ${-pw * 0.12},${pd * 0.34} ${-pw * 0.42},${pd * 0.26}`}
            fill="#6a994e"
            stroke="#1f5434"
            strokeWidth="1.2"
          />
          <rect x={pw * 0.04} y={pd * 0.08} width={pw * 0.36} height={pd * 0.26} rx="2" fill="#d4cfc4" stroke="#57534e" strokeWidth="1" />
        </g>
      );
    case 'sse_long':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={pw * 0.28} y={-pd * 0.46} width={pw * 0.22} height={pd * 0.92} fill="#e8e1d2" stroke={stroke} strokeWidth="1" />
        </g>
      );
    case 'lums_square':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="4" fill="#b46a55" stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.4} y={-pd * 0.44} width={pw * 0.8} height={pd * 0.2} rx="2" fill="#d97706" stroke="#78350f" strokeWidth="1" />
          <text x="0" y={-pd * 0.32} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fffbeb">H · EDC</text>
          <rect x={-pw * 0.36} y={-pd * 0.19} width={pw * 0.72} height={pd * 0.32} rx="2" fill="#eadbc4" stroke="#78350f" strokeWidth="1" />
          <text x="0" y={-pd * 0.0} textAnchor="middle" fontSize="7" fontWeight="800" fill="#78350f">PDC · Khokha · Baradari</text>
          <rect x={-pw * 0.4} y={pd * 0.19} width={pw * 0.8} height={pd * 0.22} rx="2" fill="#9a3412" stroke="#5d2215" strokeWidth="1" />
          <text x="0" y={pd * 0.33} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fff7ed">L · Super Store</text>
        </g>
      );
    case 'm_quad':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw * 0.36} height={pd * 0.42} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={pw * 0.14} y={-pd / 2} width={pw * 0.36} height={pd * 0.42} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw / 2} y={pd * 0.08} width={pw * 0.36} height={pd * 0.42} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={pw * 0.14} y={pd * 0.08} width={pw * 0.36} height={pd * 0.42} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.22} y={-pd * 0.22} width={pw * 0.44} height={pd * 0.44} rx="4" fill="#9fc276" stroke="#4d6e35" strokeWidth="1" />
        </g>
      );
    case 'twin_h':
      return (
        <g>
          {[-pw * 0.26, pw * 0.26].map((ox, idx) => (
            <g key={idx} transform={`translate(${ox}, 0)`}>
              <rect x={-pw * 0.2} y={-pd * 0.46} width={pw * 0.13} height={pd * 0.92} fill={fill} stroke={stroke} strokeWidth="1.4" />
              <rect x={pw * 0.07} y={-pd * 0.46} width={pw * 0.13} height={pd * 0.92} fill={fill} stroke={stroke} strokeWidth="1.4" />
              <rect x={-pw * 0.12} y={-pd * 0.14} width={pw * 0.24} height={pd * 0.28} fill={fill} stroke={stroke} strokeWidth="1.4" />
            </g>
          ))}
        </g>
      );
    case 'i_tower':
      return (
        <g>
          <rect x={-pw * 0.45} y={-pd * 0.48} width={pw * 0.9} height={pd * 0.22} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.22} y={-pd * 0.3} width={pw * 0.44} height={pd * 0.6} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.45} y={pd * 0.26} width={pw * 0.9} height={pd * 0.22} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
        </g>
      );
    case 'female_hostel':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.22} y={-pd * 0.22} width={pw * 0.44} height={pd * 0.44} rx="2" fill="#a8c682" stroke="#4d6e35" strokeWidth="1" />
        </g>
      );
    case 'tennis_courts':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill="#9bc28c" stroke="#2d5a3b" strokeWidth="1.4" />
          <rect x={-pw * 0.42} y={-pd * 0.38} width={pw * 0.84} height={pd * 0.34} fill="#2b7bb9" stroke="#f8fafc" strokeWidth="1.1" />
          <rect x={-pw * 0.42} y={pd * 0.04} width={pw * 0.84} height={pd * 0.34} fill="#2b7bb9" stroke="#f8fafc" strokeWidth="1.1" />
        </g>
      );
    case 'volleyball_court':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill="#e5d4a1" stroke="#854d0e" strokeWidth="1.4" />
          <line x1="0" y1={-pd / 2} x2="0" y2={pd / 2} stroke="#fff" strokeWidth="1.4" />
        </g>
      );
    case 'sports_white':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill="#f1f5f9" stroke="#475569" strokeWidth={sw} />
          <line x1={-pw / 2} y1={-pd / 2} x2={pw / 2} y2={pd / 2} stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1={pw / 2} y1={-pd / 2} x2={-pw / 2} y2={pd / 2} stroke="#cbd5e1" strokeWidth="1.4" />
        </g>
      );
    case 'cricket_oval':
      return (
        <g>
          <ellipse cx={0} cy={0} rx={pw / 2} ry={pd / 2} fill="#7bb661" stroke="#f8fafc" strokeWidth="2.2" />
          <ellipse cx={0} cy={0} rx={pw * 0.43} ry={pd * 0.42} fill="none" stroke="#e2f0d9" strokeWidth="1.1" strokeDasharray="4 4" />
          <rect x={-3} y={-10} width="6" height="20" fill="#d6b88d" />
        </g>
      );
    case 'turf_field':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="8" fill="#89bd6d" stroke="#f8fafc" strokeWidth="1.8" strokeDasharray="5 4" />
        </g>
      );
    case 'gate_pin':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="4" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
        </g>
      );
    case 'parking':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill="#9a958c" stroke={stroke} strokeWidth="1.3" />
          {Array.from({ length: 5 }, (_, i) => {
            const x = -pw * 0.38 + (i * pw * 0.76) / 4;
            return <line key={i} x1={x} y1={-pd * 0.35} x2={x} y2={pd * 0.35} stroke="#e7e2d7" strokeWidth="1.1" />;
          })}
        </g>
      );
    case 'utility_rect':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-pw * 0.3} y={-pd * 0.3} width={pw * 0.6} height={pd * 0.25} fill="#cbd5e1" opacity="0.6" />
        </g>
      );
    case 'law':
      return (
        <g>
          <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="2" fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={pw * 0.24} y={-pd * 0.42} width={pw * 0.2} height={pd * 0.84} fill="#9c4230" />
        </g>
      );
    default:
      return <rect x={-pw / 2} y={-pd / 2} width={pw} height={pd} rx="3" fill={fill} stroke={stroke} strokeWidth={sw} />;
  }
}
