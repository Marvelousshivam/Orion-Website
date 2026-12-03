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

function run() {
  fs.mkdirSync(generatedSrcDir, { recursive: true });
  fs.mkdirSync(mediaOutRoot, { recursive: true });
  fs.mkdirSync(downloadsOutRoot, { recursive: true });

  if (!fs.existsSync(setupsRoot)) {
    fs.writeFileSync(path.join(generatedSrcDir, 'setups.json'), '[]');
    console.log('[ingest-setups] No setups/ directory found; wrote empty catalog.');
    return;
  }

  const dirs = fs
    .readdirSync(setupsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const setups = [];

  for (const slug of dirs) {
    const setupDir = path.join(setupsRoot, slug);
    const files = fs.readdirSync(setupDir);
    const orionFile = files.find((f) => f.toLowerCase().endsWith('.orion'));
    if (!orionFile) {
      console.warn(`[ingest-setups] Skipping "${slug}" (no .orion file found)`);
      continue;
    }

    const orionPath = path.join(setupDir, orionFile);
    const buf = fs.readFileSync(orionPath);
    const entries = readZipEntries(buf);
    const backupLoader = entries.get('backup.json');
    if (!backupLoader) {
      console.warn(`[ingest-setups] Skipping "${slug}" (backup.json missing in ${orionFile})`);
      continue;
    }

    const backup = JSON.parse(backupLoader().toString('utf8'));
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
    for (const [entryName, load] of entries.entries()) {
      if (/^wallpaper_portrait\.(png|jpe?g|webp)$/i.test(entryName)) {
        const wallOutName = entryName.toLowerCase();
        fs.writeFileSync(path.join(outMediaDir, wallOutName), load());
        wallpaperUrl = `/setups-generated/${slug}/${wallOutName}`;
        break;
      }
    }

    const screenshotFiles = pickScreenshots(files);
    const screenshots = screenshotFiles.map((fname) => {
      fs.copyFileSync(path.join(setupDir, fname), path.join(outMediaDir, fname));
      return `/setups-generated/${slug}/${fname}`;
    });
    if (screenshots.length === 0 && wallpaperUrl) {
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

  fs.writeFileSync(path.join(generatedSrcDir, 'setups.json'), JSON.stringify(setups, null, 2));
  console.log(`[ingest-setups] Ingested ${setups.length} setup(s): ${setups.map((x) => x.slug).join(', ')}`);
}

run();
