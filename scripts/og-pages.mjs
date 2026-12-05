/**
 * Share posters for the site's pages (public/og/*.jpg), made at build time from the real
 * setups and screenshots. Runs after ingest-setups.mjs, which stages the setup wallpapers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPoster } from './og-poster.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...p) => path.join(root, 'public', ...p);
const outDir = pub('og');
fs.mkdirSync(outDir, { recursive: true });

/** Setup pictures staged by the ingest: a home screenshot if there is one, else the wallpaper. */
function setupPictures() {
  const dir = pub('setups-generated');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort().map((slug) => {
    for (const f of ['home.web.webp', 'wallpaper_preview.webp', 'wallpaper_portrait.png']) {
      const p = path.join(dir, slug, f);
      if (fs.existsSync(p)) return p;
    }
    return null;
  }).filter(Boolean);
}

const pics = setupPictures();
const existing = (...files) => files.map((f) => pub(f)).filter((p) => fs.existsSync(p));

const posters = {
  setups: {
    kicker: 'ORION SETUPS',
    title: 'Real setups. One .orion away.',
    bullets: ['Whole setups or just the look', 'Depth clocks, icon packs, wallpapers', 'Free, opens straight in Orion'],
    images: pics.slice(0, 3),
  },
  community: {
    kicker: 'ORION COMMUNITY SETUPS',
    title: 'Setups people shared.',
    bullets: ['.orion: the whole setup', '.odock: just the look', 'Tap a file and Orion opens it'],
    images: pics.slice(-3).reverse(),
  },
  submit: {
    kicker: 'SHARE YOUR SETUP',
    title: 'Show off your home screen.',
    bullets: ['Drop your .orion or .odock', 'Hidden apps and personal details stay out', 'Get a share link with its own preview'],
    images: pics.slice(1, 2),
  },
  docs: {
    kicker: 'ORION USER GUIDE',
    title: 'Every Orion feature, explained.',
    bullets: ['Home, drawer and search', 'Depth clock and Fit Around', 'Privacy, focus and every setting'],
    images: existing('docs-screens/home-vertical.jpg', 'docs-screens/studio-vertical.jpg', 'docs-screens/drawer-text.jpg'),
  },
};

for (const [name, p] of Object.entries(posters)) {
  try {
    const jpg = await renderPoster({ ...p, footer: 'ORION LAUNCHER FOR ANDROID  ·  BY GXDEVS' });
    fs.writeFileSync(path.join(outDir, `${name}.jpg`), jpg);
    console.log(`[og] ${name}.jpg ${Math.round(jpg.length / 1024)} KB`);
  } catch (e) {
    console.warn(`[og] ${name}: ${e.message}`);
  }
}
