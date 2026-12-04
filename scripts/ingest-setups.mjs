import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const rootDir = process.cwd();
const setupsRoot = path.join(rootDir, 'setups');
const generatedSrcDir = path.join(rootDir, 'src', 'generated');
const mediaOutRoot = path.join(rootDir, 'public', 'setups-generated');
const downloadsOutRoot = path.join(rootDir, 'public', 'downloads', 'setups');

/**
 * Pure Node ZIP Central Directory extractor supporting Stored (0) & Deflate (8),
 * including Java/Android ZipOutputStream data-descriptor entries (flag bit 3).
 */
function readZipEntries(buf) {
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .orion archive (EOCD signature not found)');
  }

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = new Map();
  let ptr = cdOffset;

  for (let i = 0; i < cdCount; i++) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const fnameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOff = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + fnameLen);

    ptr += 46 + fnameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;

    if (localOff + 30 > buf.length || buf.readUInt32LE(localOff) !== 0x04034b50) continue;
    const lfNameLen = buf.readUInt16LE(localOff + 26);
    const lfExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lfNameLen + lfExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);

    entries.set(name, () => {
      if (method === 0) return slice;
      if (method === 8) return zlib.inflateRawSync(slice);
      throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    });
  }
  return entries;
}

/**
 * The look-only settings a .odock carries. Keep in step with BackupManager.LOOK_KEYS in the app:
 * opening a .odock changes only these (and the wallpaper); apps, layout and widgets stay.
 */
const LOOK_KEYS = new Set([
  'homeBackgroundEffect', 'homeEffectIntensity', 'wallpaperEffectOnWorkspace', 'wallpaperBlurLayer',
  'drawerBackgroundEffect', 'drawerEffectIntensity', 'drawerBackgroundBlur', 'wallpaperDimLevel',
  'applyWallpaperToDrawer', 'applyWallpaperToLockScreen', 'textHomeWallpaperDim', 'textHomeWallpaperBlur',
  'wallpaperDepthClockEnabled', 'wallpaperDepthThreshold', 'wallpaperDepthCutoutAlpha', 'wallpaperDepthSoftness',
  'showClock', 'clockType', 'clockFont', 'clockColorTheme', 'clockCardStyle', 'clockScale', 'clockDigitMotion',
  'depthClockOnHome', 'depthClockFace', 'depthClockStyle', 'depthClockShowDate', 'depthClockFitSubject', 'depthClockFitGap',
  'depthClockX', 'depthClockY', 'depthClockW', 'depthClockH', 'depthClockFx', 'depthClockWallTone', 'depthClockWeight',
  'clockCustomArgb', 'clockColorBrightness', 'clockColorAlpha', 'clockFill', 'clockGradDir', 'clockGradEndArgb', 'clockGradBalance',
  'drawerDefaultLayoutMode', 'drawerGridColumns', 'drawerGridRows', 'drawerGridFillPage', 'drawerLongScroll',
  'drawerTabBarPosition', 'drawerTabBarStyle', 'drawerTabCardCurve', 'drawerCellHeightFactor', 'drawerLeftRightMarginFactor',
  'drawerPaddingTopFactor', 'drawerIconSizeFactor', 'drawerIconLabelSizeFactor', 'showIconLabelsInDrawer', 'twoLineAllApps',
  'drawerOpacity', 'pageTransition',
  'iconShape', 'iconScale', 'iconStyle', 'iconBgPalette', 'iconBadgeEffect', 'iconMonochromeThemed', 'iconMonochromeTint',
  'showLabels', 'labelFontSize', 'twoLineLabels', 'accentColorHex', 'amoledBlack',
  'searchBarStyle', 'searchBarGlass', 'searchBarFill', 'searchBarFillColor', 'pageIndicatorStyle', 'weatherPillStyle', 'hideStatusBar',
]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A plain ZIP (deflate) of [name, Buffer] pairs, readable by java.util.zip. */
function writeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(0, 10); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(0, 12); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/** The .odock for a setup: its look settings plus its portrait wallpaper (same as Export look in the app). */
function buildOdock(settings, timestamp, wallpaper) {
  const look = {};
  for (const [k, v] of Object.entries(settings || {})) if (LOOK_KEYS.has(k)) look[k] = v;
  if (look.clockFont === 'CUSTOM') look.clockFont = 'SYSTEM_SANS';
  const json = JSON.stringify({ format: 'odock', version: 1, timestamp: timestamp || Date.now(), settings: look }, null, 2);
  const files = [['odock.json', Buffer.from(json, 'utf8')]];
  if (wallpaper) files.push([wallpaper.name, wallpaper.data]);
  return writeZip(files);
}

function parseFrontmatter(mdText) {
  const m = mdText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const meta = {};
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else if (val.startsWith('[') && val.endsWith(']')) {
      meta[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
      continue;
    } else if (val === 'true' || val === 'false') {
      meta[key] = val === 'true';
      continue;
    }
    meta[key] = val;
  }
  return meta;
}

function humanizeSlug(slug) {
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function labelFromPackage(pkg) {
  if (!pkg) return null;
  const map = {
    'fluffy.oneui.icons': 'Fluffy OneUI Icons',
    'com.dv.reimagined.icons': 'Reimagined Icons',
  };
  if (map[pkg]) return map[pkg];
  const parts = pkg.split('.').filter(Boolean);
  return parts[parts.length - 1]
    ? parts.slice(-2).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ')
    : pkg;
}

function pickScreenshots(dirEntries) {
  const imgExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
  const imgs = dirEntries
    .filter((f) => imgExts.has(path.extname(f).toLowerCase()) && !f.toLowerCase().startsWith('wallpaper_'))
    .sort((a, b) => {
      const rank = (n) => {
        const l = n.toLowerCase();
        if (l.startsWith('home')) return 0;
        if (l.startsWith('1')) return 1;
        if (l.startsWith('drawer')) return 2;
        if (l.startsWith('2')) return 3;
        return 10;
      };
      const ra = rank(a);
      const rb = rank(b);
      return ra !== rb ? ra - rb : a.localeCompare(b);
    });
  return imgs;
}

function cleanDirChildren(dir, keepNames) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    if (!keepNames.has(name)) {
      fs.rmSync(path.join(dir, name), { recursive: true, force: true });
    }
  }
}

function buildPresetPreviewSvg(slug, accentHex, gridStr, shapeName, accentName) {
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(accentHex) ? accentHex : '#F56A36';
  const r = shapeName === 'CIRCLE' ? '999' : shapeName === 'SQUARE' ? '6' : '14';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 486 1050" fill="none">
  <defs>
    <radialGradient id="g-${slug}" cx="28%" cy="22%" r="78%">
      <stop offset="0%" stop-color="${safeAccent}" stop-opacity="0.32"/>
      <stop offset="60%" stop-color="#111216" stop-opacity="0.96"/>
      <stop offset="100%" stop-color="#0B0B0C"/>
    </radialGradient>
  </defs>
  <rect width="486" height="1050" fill="url(#g-${slug})"/>
  <text x="243" y="210" text-anchor="middle" fill="#F2EFE8" font-family="system-ui,sans-serif" font-weight="800" font-size="112" letter-spacing="-4">09:06</text>
  <text x="243" y="256" text-anchor="middle" fill="${safeAccent}" font-family="monospace" font-size="16" letter-spacing="3">${(accentName || 'ORION PRESET').toUpperCase()}</text>
  <g transform="translate(83,380)">
    <rect x="0" y="0" width="64" height="64" rx="${r}" fill="${safeAccent}" fill-opacity="0.88"/>
    <rect x="85" y="0" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
    <rect x="170" y="0" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
    <rect x="255" y="0" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
    <rect x="0" y="88" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
    <rect x="85" y="88" width="64" height="64" rx="${r}" fill="${safeAccent}" fill-opacity="0.65"/>
    <rect x="170" y="88" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
    <rect x="255" y="88" width="64" height="64" rx="${r}" fill="#1E2026" stroke="#30323B"/>
  </g>
  <rect x="48" y="870" width="390" height="58" rx="29" fill="#17181D" stroke="#2D303A"/>
  <text x="243" y="905" text-anchor="middle" fill="#9A968E" font-family="monospace" font-size="15" letter-spacing="2">${gridStr} · ${shapeName}</text>
</svg>`;
}

function normalizeV1Preset(v1) {
  const accentHex = v1?.accent?.hex || '#8FD3FF';
  const desktop = v1?.desktop || {};
  const gestures = Array.isArray(v1?.scribeGestures) ? v1.scribeGestures : [];
  return {
    version: 1,
    timestamp: v1?.exportedAt ? Date.parse(v1.exportedAt) : 0,
    presetName: v1?.accent?.name || 'Custom Preset',
    settings: {
      gridColumns: desktop.gridColumns || 4,
      gridRows: desktop.gridRows || 4,
      iconShape: String(desktop.iconShape || 'SQUIRCLE').toUpperCase(),
      iconScale: 1,
      showLabels: true,
      darkMode: String(v1?.theme || 'DARK').toUpperCase(),
      accentColorHex: accentHex,
      wallpaperDepthClockEnabled: false,
      drawerGridColumns: desktop.gridColumns || 4,
      drawerGridRows: desktop.gridRows || 6,
      drawerBackgroundEffect: v1?.skin === 'velvet' ? 'FESTIVE_VELVET' : 'CLEAN',
      pageTransition: 'SLIDE',
      appOpenAnimation: 'ZOOM',
      scribeEnabled: gestures.length > 0,
      scribeGestures: gestures,
    },
    drawerTabs: [],
    homeWidgets: [],
  };
}

function run() {
  fs.mkdirSync(generatedSrcDir, { recursive: true });
  fs.mkdirSync(mediaOutRoot, { recursive: true });
  fs.mkdirSync(downloadsOutRoot, { recursive: true });

  if (!fs.existsSync(setupsRoot)) {
    fs.writeFileSync(path.join(generatedSrcDir, 'setups.json'), '[]');
    console.log('[ingest-setups] No setups/ directory found; wrote empty catalog.');
    return;
  }

  const rootEntries = fs.readdirSync(setupsRoot, { withFileTypes: true });
  const items = [];
  for (const d of rootEntries) {
    if (d.isDirectory()) {
      items.push({ slug: d.name, dir: path.join(setupsRoot, d.name), files: fs.readdirSync(path.join(setupsRoot, d.name)) });
    } else if (d.isFile() && d.name.toLowerCase().endsWith('.orion')) {
      const slug = d.name.replace(/\.orion$/i, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      items.push({ slug, dir: setupsRoot, files: [d.name] });
    }
  }
  items.sort((a, b) => a.slug.localeCompare(b.slug));

  const setups = [];

  for (const item of items) {
    const { slug, dir: setupDir, files } = item;
    const orionFile = files.find((f) => f.toLowerCase().endsWith('.orion'));
    if (!orionFile) {
      console.warn(`[ingest-setups] Skipping "${slug}" (no .orion file found)`);
      continue;
    }

    const orionPath = path.join(setupDir, orionFile);
    const buf = fs.readFileSync(orionPath);
    const isZip = buf.length >= 4 && buf.readUInt32LE(0) === 0x04034b50;

    let backup;
    let entries = new Map();
    if (isZip) {
      entries = readZipEntries(buf);
      const backupLoader = entries.get('backup.json');
      if (!backupLoader) {
        console.warn(`[ingest-setups] Skipping "${slug}" (backup.json missing in ${orionFile})`);
        continue;
      }
      backup = JSON.parse(backupLoader().toString('utf8'));
    } else {
      try {
        backup = normalizeV1Preset(JSON.parse(buf.toString('utf8')));
      } catch {
        console.warn(`[ingest-setups] Skipping "${slug}" (unrecognized non-ZIP .orion format)`);
        continue;
      }
    }
    const s = backup.settings || {};
    const tabs = Array.isArray(backup.drawerTabs) ? backup.drawerTabs.map((t) => t.label).filter(Boolean) : [];
    const widgets = Array.isArray(backup.homeWidgets) ? backup.homeWidgets.map((w) => w.providerClass).filter(Boolean) : [];

    // Optional post.md or meta.json
    let meta = {};
    const mdFile = files.find((f) => f.toLowerCase() === 'post.md' || f.toLowerCase() === 'readme.md');
    const jsonMetaFile = files.find((f) => f.toLowerCase() === 'meta.json' || f.toLowerCase() === 'setup.json');
    if (jsonMetaFile) {
      try {
        meta = JSON.parse(fs.readFileSync(path.join(setupDir, jsonMetaFile), 'utf8'));
      } catch {}
    } else if (mdFile) {
      meta = parseFrontmatter(fs.readFileSync(path.join(setupDir, mdFile), 'utf8'));
    }

    // Copy raw .orion download (exact untouched archive ready for Android Orion import)
    const outDlDir = path.join(downloadsOutRoot, slug);
    fs.mkdirSync(outDlDir, { recursive: true });
    fs.copyFileSync(orionPath, path.join(outDlDir, orionFile));

    // Stage screenshots + extract embedded wallpaper from .orion
    const outMediaDir = path.join(mediaOutRoot, slug);
    fs.mkdirSync(outMediaDir, { recursive: true });

    let wallpaperUrl = null;
    let wallpaperEntry = null;
    for (const [entryName, load] of entries.entries()) {
      if (/^wallpaper_portrait\.(png|jpe?g|webp)$/i.test(entryName)) {
        const wallOutName = entryName.toLowerCase();
        const data = load();
        fs.writeFileSync(path.join(outMediaDir, wallOutName), data);
        wallpaperUrl = `/setups-generated/${slug}/${wallOutName}`;
        wallpaperEntry = { name: entryName, data };
        break;
      }
    }

    // The look only (.odock): wallpaper, clock, colours, icons and drawer style, never the layout.
    const lookFile = orionFile.replace(/\.orion$/i, '') + '.odock';
    const lookBuf = buildOdock(backup.settings, backup.timestamp, wallpaperEntry);
    fs.writeFileSync(path.join(outDlDir, lookFile), lookBuf);

    const screenshotFiles = pickScreenshots(files);
    const screenshots = screenshotFiles.map((fname) => {
      fs.copyFileSync(path.join(setupDir, fname), path.join(outMediaDir, fname));
      return `/setups-generated/${slug}/${fname}`;
    });
    if (screenshots.length === 0 && wallpaperUrl) {
      screenshots.push(wallpaperUrl);
    }
    if (screenshots.length === 0) {
      const gridLabel = `${s.gridColumns || 4} × ${s.gridRows || 4}`;
      const shapeLabel = String(s.iconShape || 'SQUIRCLE').toUpperCase();
      const svgOut = path.join(outMediaDir, 'preview.svg');
      fs.writeFileSync(svgOut, buildPresetPreviewSvg(slug, s.accentColorHex || '#8FD3FF', gridLabel, shapeLabel, backup.presetName));
      wallpaperUrl = `/setups-generated/${slug}/preview.svg`;
      screenshots.push(wallpaperUrl);
    }

    const iconPackPkg = s.selectedIconPackPackage || null;
    const iconPackLabel = meta.iconPackName || labelFromPackage(iconPackPkg);
    const createdMs = typeof backup.timestamp === 'number' && backup.timestamp > 0 ? backup.timestamp : fs.statSync(orionPath).mtimeMs;
    const autoTags = [];
    if (s.wallpaperDepthClockEnabled) autoTags.push('Depth Clock');
    if (s.drawerBackgroundBlur) autoTags.push('Glass Drawer');
    if (s.scribeEnabled) autoTags.push('Scribe');
    if (s.iconShape) autoTags.push(humanizeSlug(String(s.iconShape).toLowerCase()));

    const specs = {
      accentHex: s.accentColorHex || '#F56A36',
      darkMode: s.darkMode || 'DARK',
      grid: `${s.gridColumns || 4} × ${s.gridRows || 8}`,
      drawerGrid: `${s.drawerGridColumns || 4} × ${s.drawerGridRows || 8}`,
      iconShape: String(s.iconShape || 'SQUIRCLE').toUpperCase(),
      iconScale: Number((s.iconScale ?? 1).toFixed(2)),
      iconPackPackage: iconPackPkg,
      iconPackName: iconPackLabel,
      iconPackPlayUrl: iconPackPkg ? `https://play.google.com/store/apps/details?id=${encodeURIComponent(iconPackPkg)}` : null,
      depthClockEnabled: Boolean(s.wallpaperDepthClockEnabled),
      depthClockFace: s.depthClockFace || null,
      clockFont: s.clockFont || null,
      drawerTabBar: s.drawerTabBarPosition
        ? `${humanizeSlug(String(s.drawerTabBarPosition).toLowerCase())} · ${humanizeSlug(String(s.drawerTabBarStyle || 'DEFAULT').toLowerCase())}`
        : null,
      drawerBlur: s.drawerBackgroundEffect ? humanizeSlug(String(s.drawerBackgroundEffect).toLowerCase()) : null,
      drawerTabNames: tabs,
      widgetNames: widgets,
      transition: humanizeSlug(String(s.pageTransition || 'SLIDE').toLowerCase()),
      appOpenAnimation: humanizeSlug(String(s.appOpenAnimation || 'ZOOM').toLowerCase()),
      scribeEnabled: Boolean(s.scribeEnabled),
      backupVersion: backup.version ?? 1,
    };

    // Privacy-safe public settings subset (never exposes personal appPreferencesList or location)
    const rawPreviewJson = {
      schema: `ORION-BACKUP-V${specs.backupVersion}`,
      grid: { columns: s.gridColumns, rows: s.gridRows, shape: s.iconShape, iconScale: specs.iconScale, showLabels: s.showLabels },
      clock: { depthEnabled: s.wallpaperDepthClockEnabled, face: s.depthClockFace, font: s.clockFont, fx: s.depthClockFx },
      drawer: { columns: s.drawerGridColumns, rows: s.drawerGridRows, tabPosition: s.drawerTabBarPosition, tabStyle: s.drawerTabBarStyle, effect: s.drawerBackgroundEffect, tabs },
      theme: { darkMode: s.darkMode, accentColorHex: s.accentColorHex, iconPack: iconPackPkg },
      motion: { pageTransition: s.pageTransition, appOpen: s.appOpenAnimation, scribeEnabled: s.scribeEnabled },
      widgets: widgets,
    };

    setups.push({
      slug,
      title: meta.title || humanizeSlug(slug),
      author: String(meta.author || 'Community').replace(/^@/, ''),
      description:
        meta.description ||
        `${specs.grid} ${specs.iconShape.toLowerCase()} layout${specs.depthClockEnabled ? ` with ${specs.depthClockFace || 'Depth'} clock` : ''} and ${tabs.length || 0} drawer tabs.`,
      tags: Array.isArray(meta.tags) && meta.tags.length > 0 ? meta.tags : autoTags,
      featured: Boolean(meta.featured),
      createdAt: meta.createdAt || new Date(createdMs).toISOString().slice(0, 10),
      fileName: orionFile,
      fileSizeBytes: buf.length,
      downloadUrl: `/downloads/setups/${slug}/${orionFile}`,
      lookFileName: lookFile,
      lookFileSizeBytes: lookBuf.length,
      lookDownloadUrl: `/downloads/setups/${slug}/${lookFile}`,
      wallpaperUrl,
      screenshots,
      specs,
      rawPreviewJson,
    });
  }

  // Clean stale directories only (preserves parent folder handle for Vite dev watcher)
  const activeSlugs = new Set(setups.map((x) => x.slug));
  cleanDirChildren(mediaOutRoot, activeSlugs);
  cleanDirChildren(downloadsOutRoot, activeSlugs);

  // Featured first, then newest date first
  setups.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });

  return setups;
}

/**
 * Web-display copies: screenshots and the gallery wallpaper become WebP at phone-screen width,
 * so the storefront never ships multi-megabyte PNGs. The untouched wallpaper stays as the download.
 * Falls back to the original files if sharp is unavailable.
 */
const WEB_MAX_W = 720;
async function optimiseMedia(setups) {
  let sharp = null;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    console.warn('[ingest-setups] sharp not available; serving original screenshots');
  }
  const publicDir = path.join(rootDir, 'public');
  const toFsPath = (url) => path.join(publicDir, ...url.split('/').filter(Boolean));

  async function webCopy(url, outName) {
    if (!url || !/\.(png|jpe?g|webp|avif)$/i.test(url)) return { url, w: null, h: null };
    const src = toFsPath(url);
    if (!sharp) return { url, w: null, h: null };
    const outUrl = url.replace(/[^/]+$/, outName);
    const img = sharp(src).rotate().resize({ width: WEB_MAX_W, withoutEnlargement: true });
    const info = await img.webp({ quality: 80, effort: 5 }).toFile(toFsPath(outUrl));
    if (outUrl !== url && /\.(png|jpe?g)$/i.test(url) && !/wallpaper_portrait/i.test(url)) {
      fs.rmSync(src, { force: true });
    }
    return { url: outUrl, w: info.width, h: info.height };
  }

  for (const setup of setups) {
    const dims = {};
    const shots = [];
    for (const url of setup.screenshots) {
      if (url === setup.wallpaperUrl) {
        shots.push(url);
        continue;
      }
      const r = await webCopy(url, url.split('/').pop().replace(/\.[a-z0-9]+$/i, '.web.webp'));
      shots.push(r.url);
      if (r.w) dims[r.url] = [r.w, r.h];
    }
    let wallpaperPreviewUrl = setup.wallpaperUrl;
    if (setup.wallpaperUrl && /wallpaper_portrait/i.test(setup.wallpaperUrl)) {
      const r = await webCopy(setup.wallpaperUrl, 'wallpaper_preview.webp');
      wallpaperPreviewUrl = r.url;
      if (r.w) dims[r.url] = [r.w, r.h];
    }
    setup.screenshots = shots.map((u) => (u === setup.wallpaperUrl ? wallpaperPreviewUrl : u));
    setup.wallpaperPreviewUrl = wallpaperPreviewUrl;
    setup.mediaDims = dims;
  }
}

const ingested = run();
if (ingested) {
  await optimiseMedia(ingested);
  fs.writeFileSync(path.join(generatedSrcDir, 'setups.json'), JSON.stringify(ingested, null, 2));
  console.log(`[ingest-setups] Ingested ${ingested.length} setup(s): ${ingested.map((x) => x.slug).join(', ')}`);
}
