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
  wallpaperUrl: string | null;
  screenshots: string[];
  specs: OrionSetupSpecs;
  rawPreviewJson: Record<string, unknown>;
}

export const SETUPS_CATALOG = rawSetups as OrionSetupItem[];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
