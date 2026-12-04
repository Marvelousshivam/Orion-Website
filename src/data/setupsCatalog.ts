import rawSetups from '../generated/setups.json';

export interface OrionSetupSpecs {
  accentHex: string;
  darkMode: string;
  grid: string;
  drawerGrid: string;
  iconShape: string;
  iconScale: number;
  iconPackPackage: string | null;
  iconPackName: string | null;
  iconPackPlayUrl: string | null;
  depthClockEnabled: boolean;
  depthClockFace: string | null;
  clockFont: string | null;
  drawerTabBar: string | null;
  drawerBlur: string | null;
  drawerTabNames: string[];
  widgetNames: string[];
  transition: string;
  appOpenAnimation: string;
  scribeEnabled: boolean;
  backupVersion: number;
}

export interface OrionSetupItem {
  slug: string;
  title: string;
  author: string;
  description: string;
  tags: string[];
  featured: boolean;
  createdAt: string;
  fileName: string;
  fileSizeBytes: number;
  downloadUrl: string;
  /** The look only (.odock), built from the .orion at ingest: wallpaper, clock, colours, drawer style. */
  lookFileName?: string;
  lookFileSizeBytes?: number;
  lookDownloadUrl?: string;
  wallpaperUrl: string | null;
  wallpaperPreviewUrl?: string | null;
  screenshots: string[];
  mediaDims?: Record<string, number[]>;
  ogImage?: string;
  specs: OrionSetupSpecs;
  rawPreviewJson: Record<string, unknown>;
}

export interface CompactSetupIndexEntry {
  slug: string;
  title: string;
  author: string;
  tags: string[];
  featured: boolean;
  createdAt: string;
  fileName: string;
  sizeBytes: number;
  accentHex: string;
  thumb: string;
  drawerThumb: string;
  summary: string;
  downloadUrl: string;
}

export const SETUPS_CATALOG = rawSetups as unknown as OrionSetupItem[];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function mediaSize(setup: OrionSetupItem, url: string): { width?: number; height?: number } {
  const d = setup.mediaDims?.[url];
  return d ? { width: d[0], height: d[1] } : {};
}

export function formatCompactSpec(s: OrionSetupItem): string {
  const clockTxt = s.specs.depthClockEnabled
    ? `${s.specs.depthClockFace || 'Depth'} Clock`
    : null;
  return [`${s.specs.grid} ${s.specs.iconShape.toLowerCase()}`, clockTxt, s.specs.iconPackName || null]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Prevents filter bar explosion when community tags scale to 1,000+ setups:
 * keeps core launcher capabilities + top frequency tags capped at `max`.
 */
export function getCuratedFilterTags(items: OrionSetupItem[], max = 8): string[] {
  const counts = new Map<string, number>();
  for (const s of items) {
    for (const raw of s.tags) {
      const t = raw.trim();
      if (!t) continue;
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([t]) => t);
}
