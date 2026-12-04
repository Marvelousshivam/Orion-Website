import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';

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

function buildSetupOgSvg({ title, author, summary, accentHex, thumbDataUri }) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#F56A36';
  const esc = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tTitle = esc(title.slice(0, 32));
  const tAuthor = esc(`@${author}`);
  const tSum = esc(summary.slice(0, 68));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="ogGlow" cx="76%" cy="50%" r="52%">
      <stop offset="0%" stop-color="${safeHex}" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#0B0B0C" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="phoneClip">
      <rect x="850" y="64" width="236" height="502" rx="34"/>
    </clipPath>
  </defs>
  <rect width="1200" height="630" fill="#0B0B0C"/>
  <rect width="1200" height="630" fill="url(#ogGlow)"/>
  <circle cx="88" cy="96" r="7" fill="${safeHex}"/>
  <text x="108" y="102" fill="#9E9B93" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" letter-spacing="3">ORION SETUP BLUEPRINT · ${esc(tAuthor.toUpperCase())}</text>
  <text x="80" y="255" fill="#F4F2ED" font-family="DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="800">${tTitle}</text>
  <text x="80" y="318" fill="#B5B2AA" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">${tSum}</text>
  <rect x="80" y="420" width="290" height="58" rx="29" fill="${safeHex}"/>
  <text x="225" y="457" text-anchor="middle" fill="#0B0B0C" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700">Download .orion</text>
  <text x="80" y="544" fill="#686660" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" letter-spacing="2">ANDROID LAUNCHER · ZERO TELEMETRY · PORTABLE ARCHIVE</text>
  <rect x="842" y="56" width="252" height="518" rx="40" fill="#141519" stroke="${safeHex}" stroke-opacity="0.45" stroke-width="3"/>
  ${thumbDataUri ? `<image href="${thumbDataUri}" x="850" y="64" width="236" height="502" preserveAspectRatio="xMidYMid slice" clip-path="url(#phoneClip)"/>` : `<rect x="850" y="64" width="236" height="502" rx="34" fill="#18191F"/>`}
  <circle cx="968" cy="84" r="6" fill="#060608"/>
</svg>`;
}

function buildPresetPreviewSvg(slug, accentHex, gridStr, shapeName, accentName) {
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(accentHex) ? accentHex : '#F56A36';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 486 1050" fill="none">
  <defs>
    <linearGradient id="bg-${slug}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141824"/>
      <stop offset="52%" stop-color="#18121E"/>
      <stop offset="100%" stop-color="#090A0D"/>
    </linearGradient>
    <radialGradient id="g-${slug}" cx="50%" cy="32%" r="68%">
      <stop offset="0%" stop-color="${safeAccent}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${safeAccent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="mtn-${slug}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#271D34"/>
      <stop offset="100%" stop-color="#0A0B0E"/>
    </linearGradient>
  </defs>
  <rect width="486" height="1050" fill="url(#bg-${slug})"/>
  <rect width="486" height="1050" fill="url(#g-${slug})"/>
  <text x="243" y="340" text-anchor="middle" fill="#F2EFE8" font-family="system-ui,sans-serif" font-weight="800" font-size="146" letter-spacing="-6">09:06</text>
  <text x="243" y="392" text-anchor="middle" fill="${safeAccent}" font-family="monospace" font-size="15" letter-spacing="3">${(accentName || 'ORION PRESET').toUpperCase()}</text>
  <path d="M0 1050 L0 700 L118 545 L243 415 L368 552 L486 675 L486 1050 Z" fill="url(#mtn-${slug})"/>
  <path d="M118 545 L243 415 L368 552" stroke="${safeAccent}" stroke-opacity="0.55" stroke-width="2" fill="none"/>
  <rect x="44" y="838" width="398" height="54" rx="27" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)"/>
  <text x="243" y="870" text-anchor="middle" fill="#D5D2CA" font-family="monospace" font-size="14" letter-spacing="1.5">${gridStr} · ${shapeName}</text>
  <rect x="88" y="920" width="310" height="56" rx="28" fill="rgba(18,19,26,0.75)" stroke="rgba(255,255,255,0.14)"/>
  <circle cx="150" cy="948" r="14" fill="${safeAccent}" fill-opacity="0.9"/>
  <circle cx="212" cy="948" r="14" fill="#3B82F6" fill-opacity="0.85"/>
  <circle cx="274" cy="948" r="14" fill="#10B981" fill-opacity="0.85"/>
  <circle cx="336" cy="948" r="14" fill="#E2E8F0" fill-opacity="0.85"/>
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

const WEB_MAX_W = 720;

async function optimiseSetupMedia(record) {
  let sharp = null;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    return;
  }

  const publicDir = path.join(rootDir, 'public');
  const toFsPath = (url) => path.join(publicDir, ...url.split('/').filter(Boolean));

  async function webCopy(url, outName) {
    if (!url || !/\.(png|jpe?g|webp|avif)$/i.test(url)) return { url, w: null, h: null };
    const src = toFsPath(url);
    if (!fs.existsSync(src)) return { url, w: null, h: null };
    const outUrl = url.replace(/[^/]+$/, outName);
    const info = await sharp(src).rotate().resize({ width: WEB_MAX_W, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toFile(toFsPath(outUrl));
    if (outUrl !== url && /\.(png|jpe?g)$/i.test(url) && !/wallpaper_portrait/i.test(url)) {
      fs.rmSync(src, { force: true });
    }
    return { url: outUrl, w: info.width, h: info.height };
  }

  const dims = {};
  const shots = [];
  for (const url of record.screenshots) {
    if (url === record.wallpaperUrl) {
      shots.push(url);
      continue;
    }
    const r = await webCopy(url, url.split('/').pop().replace(/\.[a-z0-9]+$/i, '.web.webp'));
    shots.push(r.url);
    if (r.w) dims[r.url] = [r.w, r.h];
  }

  let wallpaperPreviewUrl = record.wallpaperUrl;
  if (record.wallpaperUrl && /wallpaper_portrait/i.test(record.wallpaperUrl)) {
    const r = await webCopy(record.wallpaperUrl, 'wallpaper_preview.webp');
    wallpaperPreviewUrl = r.url;
    if (r.w) dims[r.url] = [r.w, r.h];
  }
  record.screenshots = shots.map((u) => (u === record.wallpaperUrl ? wallpaperPreviewUrl : u));
  record.wallpaperPreviewUrl = wallpaperPreviewUrl;
  record.mediaDims = dims;
}

async function run() {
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

  const cacheFile = path.join(generatedSrcDir, '.ingest-cache.json');
  const CACHE_VER = 5; // 5: entries carry the .odock look file
  let prevCache = {};
  try {
    const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    if (parsed?.ver === CACHE_VER && parsed.items) prevCache = parsed.items;
  } catch {}
  const nextCache = {};

  const setups = [];
  let cacheHits = 0;
  let rebuilt = 0;

  for (const item of items) {
    const { slug, dir: setupDir, files } = item;
    const orionFile = files.find((f) => f.toLowerCase().endsWith('.orion'));
    if (!orionFile) {
      console.warn(`[ingest-setups] Skipping "${slug}" (no .orion file found)`);
      continue;
    }

    const orionPath = path.join(setupDir, orionFile);
    const orionStat = fs.statSync(orionPath);
    const metaFile = files.find((f) => ['post.md', 'readme.md', 'meta.json', 'setup.json'].includes(f.toLowerCase()));
    const metaMtime = metaFile ? fs.statSync(path.join(setupDir, metaFile)).mtimeMs : 0;
    const sig = `${orionStat.mtimeMs}:${orionStat.size}:${metaMtime}:${files.join('|')}`;

    const outDlFile = path.join(downloadsOutRoot, slug, orionFile);
    const outMediaDir = path.join(mediaOutRoot, slug);
    const cached = prevCache[slug];
    const outLookFile = path.join(downloadsOutRoot, slug, orionFile.replace(/\.orion$/i, '') + '.odock');
    if (cached && cached.sig === sig && cached.entry && fs.existsSync(outDlFile) && fs.existsSync(outLookFile) && fs.existsSync(outMediaDir)) {
      setups.push(cached.entry);
      nextCache[slug] = cached;
      cacheHits++;
      continue;
    }
    rebuilt++;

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

    const record = {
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
      ogImage: '/og-image.png',
      specs,
      rawPreviewJson,
    };

    try {
      const thumbRel = screenshots[0] || '';
      const thumbDisk = thumbRel ? path.join(rootDir, 'public', thumbRel.replace(/^\//, '')) : '';
      let thumbDataUri = '';
      if (thumbDisk && fs.existsSync(thumbDisk) && /\.(png|jpe?g)$/i.test(thumbDisk)) {
        const mime = /\.png$/i.test(thumbDisk) ? 'image/png' : 'image/jpeg';
        thumbDataUri = `data:${mime};base64,${fs.readFileSync(thumbDisk).toString('base64')}`;
      }
      const ogSvg = buildSetupOgSvg({
        title: record.title,
        author: record.author,
        summary: `${specs.grid} ${specs.iconShape.toLowerCase()} · ${specs.iconPackName || 'System Icons'}`,
        accentHex: specs.accentHex,
        thumbDataUri,
      });
      const resvg = new Resvg(ogSvg, { fitTo: { mode: 'width', value: 1200 } });
      fs.writeFileSync(path.join(outMediaDir, 'og.png'), resvg.render().asPng());
      record.ogImage = `/setups-generated/${slug}/og.png`;
    } catch {}

    await optimiseSetupMedia(record);

    setups.push(record);
    nextCache[slug] = { sig, entry: record };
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

  // 1. Full build-time catalog for [slug].astro
  fs.writeFileSync(path.join(generatedSrcDir, 'setups.json'), JSON.stringify(setups, null, 2));
  fs.writeFileSync(cacheFile, JSON.stringify({ ver: CACHE_VER, items: nextCache }));

  // 2. Lean public index (~220B/item) supporting instant search/filter/windowing across 1,000+ setups
  const compactIndex = setups.map((s) => {
    const clockTxt = s.specs.depthClockEnabled ? `${humanizeSlug(String(s.specs.depthClockFace || 'Depth').toLowerCase())} Clock` : null;
    const summary = [
      `${s.specs.grid} ${s.specs.iconShape.toLowerCase()}`,
      clockTxt,
      s.specs.iconPackName || null,
    ]
      .filter(Boolean)
      .join(' · ');

    return {
      slug: s.slug,
      title: s.title,
      author: s.author,
      tags: s.tags.slice(0, 5),
      featured: s.featured,
      createdAt: s.createdAt,
      fileName: s.fileName,
      sizeBytes: s.fileSizeBytes,
      accentHex: s.specs.accentHex,
      thumb: s.screenshots[0] || s.wallpaperUrl || '',
      drawerThumb: s.screenshots[1] || '',
      summary,
      downloadUrl: s.downloadUrl,
      lookUrl: s.lookDownloadUrl || '',
      lookFile: s.lookFileName || '',
    };
  });
  fs.writeFileSync(path.join(rootDir, 'public', 'setups-index.json'), JSON.stringify(compactIndex));
  console.log(`[ingest-setups] Ingested ${setups.length} setup(s) (${cacheHits} cached, ${rebuilt} rebuilt): ${setups.map((x) => x.slug).join(', ')}`);
}

await run();
