export type FestivalId =
  | 'christmas'
  | 'newyear'
  | 'holi'
  | 'diwali'
  | 'eid'
  | 'lantern'
  | 'freedom'
  | 'spring';

export type ParticleMode =
  | 'ambient-snow'
  | 'fireworks'
  | 'edge-splashes'
  | 'clean-tricolor'
  | 'minimal-stars'
  | 'sky-lanterns'
  | 'petals';

export interface FestivalSpec {
  id: FestivalId;
  label: string;
  shortLabel: string;
  tagline: string;
  colors: [string, string, string];
  moteColors: string[];
  pointHex: number;
  direction: 'down' | 'up';
  particleMode: ParticleMode;
  showPhoneMotes: boolean;
  chimeNotes: [number, number, number];
  chimeWave: OscillatorType;
}

/**
 * Toggle to `false` (or strip UI blocks under `[data-festival-picker]`) when ready for
 * pure automatic calendar-only seasonal selection after testing all festivals.
 */
export const ENABLE_FESTIVAL_PICKER = true;

export const FESTIVALS: Record<FestivalId, FestivalSpec> = {
  christmas: {
    id: 'christmas',
    label: 'Christmas & Winter',
    shortLabel: 'Winter',
    tagline: 'Dec · Frost & Evergreen',
    colors: ['#C21E3A', '#F3D38C', '#2E7D4F'],
    moteColors: ['#F7FAFF', '#F3D38C', '#D8E8F8'],
    pointHex: 0xf3d38c,
    direction: 'down',
    particleMode: 'ambient-snow',
    showPhoneMotes: true,
    chimeNotes: [880, 1174.66, 1318.51],
    chimeWave: 'sine',
  },
  newyear: {
    id: 'newyear',
    label: 'New Year Fireworks',
    shortLabel: 'New Year',
    tagline: 'Jan · Champagne Fireworks',
    colors: ['#F5D061', '#60A5FA', '#E2E8F0'],
    moteColors: ['#F5D061', '#60A5FA', '#F8FAFC', '#FDE047'],
    pointHex: 0xf5d061,
    direction: 'up',
    particleMode: 'fireworks',
    showPhoneMotes: false,
    chimeNotes: [523.25, 659.25, 1046.5],
    chimeWave: 'triangle',
  },
  holi: {
    id: 'holi',
    label: 'Holi Gulal',
    shortLabel: 'Holi',
    tagline: 'Mar · Pichkari & Gulal',
    colors: ['#F43F5E', '#FACC15', '#38BDF8'],
    moteColors: ['#F43F5E', '#FACC15', '#38BDF8', '#34D399', '#A855F7'],
    pointHex: 0xf43f5e,
    direction: 'up',
    particleMode: 'edge-splashes',
    showPhoneMotes: false,
    chimeNotes: [587.33, 739.99, 987.77],
    chimeWave: 'sine',
  },
  diwali: {
    id: 'diwali',
    label: 'Diwali Lights',
    shortLabel: 'Diwali',
    tagline: 'Oct–Nov · Diyas & Fireworks',
    colors: ['#FF8A2B', '#FFD166', '#FB7185'],
    moteColors: ['#FFD166', '#FF8A2B', '#FFF3B0', '#FB7185'],
    pointHex: 0xffb347,
    direction: 'up',
    particleMode: 'fireworks',
    showPhoneMotes: true,
    chimeNotes: [440, 659.25, 880],
    chimeWave: 'sine',
  },
  eid: {
    id: 'eid',
    label: 'Eid Crescent',
    shortLabel: 'Eid',
    tagline: 'Crescent · Fanoos & Starlight',
    colors: ['#34D399', '#FBBF24', '#A7F3D0'],
    moteColors: ['#FBBF24', '#34D399', '#FEF3C7'],
    pointHex: 0x34d399,
    direction: 'down',
    particleMode: 'minimal-stars',
    showPhoneMotes: true,
    chimeNotes: [523.25, 698.46, 987.77],
    chimeWave: 'sine',
  },
  lantern: {
    id: 'lantern',
    label: 'Sky Lanterns',
    shortLabel: 'Lanterns',
    tagline: 'Sep · Harvest & Kandeel',
    colors: ['#FB923C', '#FDE047', '#F97316'],
    moteColors: ['#FDBA74', '#FEF08A', '#FB923C'],
    pointHex: 0xfb923c,
    direction: 'up',
    particleMode: 'sky-lanterns',
    showPhoneMotes: true,
    chimeNotes: [392, 587.33, 783.99],
    chimeWave: 'sine',
  },
  freedom: {
    id: 'freedom',
    label: 'Tricolor Spark',
    shortLabel: 'Tricolor',
    tagline: 'Republic & Independence',
    colors: ['#FF9933', '#F8FAFC', '#138808'],
    moteColors: ['#FF9933', '#FFFFFF', '#138808'],
    pointHex: 0xff9933,
    direction: 'up',
    particleMode: 'clean-tricolor',
    showPhoneMotes: false,
    chimeNotes: [440, 554.37, 659.25],
    chimeWave: 'triangle',
  },
  spring: {
    id: 'spring',
    label: 'Basant Blossom',
    shortLabel: 'Blossom',
    tagline: 'Spring · Petals & Warm Sun',
    colors: ['#FB7185', '#FDE047', '#F9A8D4'],
    moteColors: ['#FDA4AF', '#FDE68A', '#FBCFE8'],
    pointHex: 0xfb7185,
    direction: 'down',
    particleMode: 'petals',
    showPhoneMotes: true,
    chimeNotes: [659.25, 830.61, 987.77],
    chimeWave: 'sine',
  },
};

export const FESTIVAL_LIST: FestivalSpec[] = [
  FESTIVALS.christmas,
  FESTIVALS.newyear,
  FESTIVALS.holi,
  FESTIVALS.diwali,
  FESTIVALS.eid,
  FESTIVALS.lantern,
  FESTIVALS.freedom,
  FESTIVALS.spring,
];

/** Approximate lunar Eid windows (2025-2030, +/- 7 days around peak). */
const EID_WINDOWS: [number, number, number][] = [
  [2025, 3, 30], [2025, 6, 6],
  [2026, 3, 20], [2026, 5, 27],
  [2027, 3, 10], [2027, 5, 16],
  [2028, 2, 26], [2028, 5, 4],
  [2029, 2, 14], [2029, 4, 24],
  [2030, 2, 4],  [2030, 4, 13],
];

function isNearEid(now: Date): boolean {
  const y = now.getFullYear();
  const t = now.getTime();
  for (const [ey, em, ed] of EID_WINDOWS) {
    if (ey !== y) continue;
    const target = new Date(ey, em - 1, ed).getTime();
    if (Math.abs(t - target) <= 8 * 86400_000) return true;
  }
  return false;
}

export function resolveAutoFestival(now: Date = new Date()): FestivalId {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  // Whole-month flagship stretches + Republic Day (Jan 20-28) & Independence Month (Aug)
  if (m === 12) return 'christmas';
  if (m === 1 && d >= 20 && d <= 28) return 'freedom';
  if (m === 1) return 'newyear';
  if (m === 3) return 'holi';
  if (m === 10 || m === 11) return 'diwali';
  if (m === 8) return 'freedom';
  if (m === 9) return 'lantern';
  if (isNearEid(now)) return 'eid';
  return 'spring';
}

export function getFestivalSpec(id?: string | null): FestivalSpec {
  if (id && id in FESTIVALS) return FESTIVALS[id as FestivalId];
  return FESTIVALS[resolveAutoFestival()];
}

export function getFestivalTagline(id: FestivalId, now: Date = new Date()): string {
  if (id === 'freedom') {
    const m = now.getMonth() + 1;
    if (m === 1) return 'Jan · Republic Day';
    if (m === 8) return 'Aug · Independence Day';
  }
  return FESTIVALS[id].tagline;
}
