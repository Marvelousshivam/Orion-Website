/**
 * Shared Depth Clock & Studio renderer for /docs (3D Orion Phone Twin + mobile canvas fallback).
 * Composites two-layer subject depth (zen-bg + zen-subject, orion-noir-bg + orion-noir-subject)
 * with Behind / Fit around / Front digit adaptation and Background-only blur.
 */

export const CLOCK_STYLES = [
  { id: 'brush', label: 'Brush', family: 'Clock Caveat Brush', outline: true },
  { id: 'poster', label: 'Poster', family: 'Clock Bebas' },
  { id: 'bold', label: 'Bold', family: 'Clock Anton' },
  { id: 'editorial', label: 'Editorial', family: 'Clock Instrument' },
  { id: 'bubble', label: 'Bubble', family: 'Clock Fredoka' },
  { id: 'dots', label: 'Dots', family: 'Clock Doto' },
  { id: 'neon', label: 'Neon', family: 'Clock Monoton' },
  { id: 'wide', label: 'Wide', family: 'Clock Unbounded' },
  { id: 'vogue', label: 'Vogue', family: 'Clock Bodoni' },
] as const;

export const CLOCK_COLORS = [
  { id: 'ink', label: 'Ink', value: '#2A2926' },
  { id: 'cream', label: 'Cream', value: '#FBF6E6' },
  { id: 'sage', label: 'Sage', value: '#566F52' },
  { id: 'straw', label: 'Straw', value: '#A9874C' },
  { id: 'orion', label: 'Orion orange', value: '#FF6A36' },
  { id: 'rose', label: 'Rose', value: '#E0708F' },
] as const;

export interface DepthSubjectDef {
  id: string;
  label: string;
  bgUrl: string;
  fgUrl?: string;
  setupShotUrl?: string;
  isLightBg: boolean;
  defaultColor: string;
}

export const CLOCK_SUBJECTS: DepthSubjectDef[] = [
  {
    id: 'zen',
    label: 'Zen Monk',
    bgUrl: '/wallpapers/zen-bg.webp',
    fgUrl: '/wallpapers/zen-subject.webp',
    isLightBg: true,
    defaultColor: '#2A2926',
  },
  {
    id: 'noir',
    label: 'Orion Noir',
    bgUrl: '/wallpapers/orion-noir-bg.webp',
    fgUrl: '/wallpapers/orion-noir-subject.webp',
    isLightBg: false,
    defaultColor: '#FBF6E6',
  },
  {
    id: 'vice',
    label: 'Vice City',
    bgUrl: '/setups-generated/vice-city-depth/wallpaper_preview.webp',
    setupShotUrl: '/setups-generated/vice-city-depth/home.web.webp',
    isLightBg: false,
    defaultColor: '#FBF6E6',
  },
  {
    id: 'batman',
    label: 'The Batman',
    bgUrl: '/setups-generated/the-batman/wallpaper_preview.webp',
    setupShotUrl: '/setups-generated/the-batman/home.web.webp',
    isLightBg: false,
    defaultColor: '#FF6A36',
  },
  {
    id: 'miles',
    label: 'Miles Morales',
    bgUrl: '/setups-generated/miles-morales-depth/wallpaper_preview.webp',
    setupShotUrl: '/setups-generated/miles-morales-depth/home.web.webp',
    isLightBg: false,
    defaultColor: '#FBF6E6',
  },
];

export type DepthLayerMode = 'behind' | 'fit' | 'front';

export interface DepthClockOptions {
  subjectId?: string;
  mode?: DepthLayerMode;
  styleId?: string;
  color?: string;
  clockY?: number; // 12..62 (% from top)
  wpBlur?: number; // 0..14 (px blur applied to background only)
}

interface AssetEntry {
  bg: HTMLImageElement;
  fg?: HTMLImageElement;
  setupShot?: HTMLImageElement;
  mask?: Uint8ClampedArray;
  ready: boolean;
}

const MW = 135;
const MH = 300;
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function createDepthClockPainter(onReady?: () => void) {
  const assets = new Map<string, AssetEntry>();
  const fontsLoaded = new Set<string>();

  let glyphLayer: HTMLCanvasElement | null = null;
  let ringLayer: HTMLCanvasElement | null = null;

  function ensureLayers(w: number, h: number) {
    if (!glyphLayer) {
      glyphLayer = document.createElement('canvas');
      ringLayer = document.createElement('canvas');
    }
    if (glyphLayer.width !== w || glyphLayer.height !== h) {
      glyphLayer.width = ringLayer!.width = w;
      glyphLayer.height = ringLayer!.height = h;
    }
    return { gctx: glyphLayer.getContext('2d')!, rctx: ringLayer!.getContext('2d')! };
  }

  function ensureFont(family: string) {
    if (fontsLoaded.has(family) || typeof document === 'undefined' || !document.fonts) return;
    fontsLoaded.add(family);
    document.fonts
      .load(`100px '${family}'`, '0123456789:')
      .then(() => onReady?.())
      .catch(() => {});
  }

  function buildMask(fgImg: HTMLImageElement): Uint8ClampedArray | undefined {
    try {
      const c = document.createElement('canvas');
      c.width = MW;
      c.height = MH;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return undefined;
      g.drawImage(fgImg, 0, 0, MW, MH);
      return g.getImageData(0, 0, MW, MH).data;
    } catch {
      return undefined;
    }
  }

  function ensureSubject(def: DepthSubjectDef): AssetEntry {
    const existing = assets.get(def.id);
    if (existing) return existing;

    const bg = new Image();
    bg.decoding = 'async';
    const entry: AssetEntry = { bg, ready: false };

    const checkReady = () => {
      const bgOk = bg.complete && bg.naturalWidth > 0;
      const fgOk = !entry.fg || (entry.fg.complete && entry.fg.naturalWidth > 0);
      if (bgOk && fgOk) {
        if (entry.fg && !entry.mask) entry.mask = buildMask(entry.fg);
        entry.ready = true;
        onReady?.();
      }
    };

    bg.onload = checkReady;
    bg.src = def.bgUrl;

    if (def.fgUrl) {
      const fg = new Image();
      fg.decoding = 'async';
      fg.onload = checkReady;
      fg.src = def.fgUrl;
      entry.fg = fg;
    }

    if (def.setupShotUrl) {
      const s = new Image();
      s.decoding = 'async';
      s.onload = () => onReady?.();
      s.src = def.setupShotUrl;
      entry.setupShot = s;
    }

    assets.set(def.id, entry);
    return entry;
  }

  function subjectTop(mask: Uint8ClampedArray | undefined, W: number, H: number, x0: number, x1: number, y: number): number {
    if (!mask) return H;
    const MK = W / MW;
    const c0 = Math.max(0, Math.floor(x0 / MK));
    const c1 = Math.min(MW - 1, Math.ceil(x1 / MK));
    const r0 = Math.max(0, Math.floor(y / MK));
    let best = MH;
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r < best; r++) {
        if (mask[(r * MW + c) * 4 + 3] > 60) {
          best = r;
          break;
        }
      }
    }
    return best * (H / MH);
  }

  function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number, blurPx = 0) {
    const tr = W / H;
    const sr = img.naturalWidth / img.naturalHeight;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (sr > tr) {
      sw = sh * tr;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = sw / tr;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.save();
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    ctx.restore();
  }

  return {
    preloadDefault() {
      ensureSubject(CLOCK_SUBJECTS[0]);
      ensureSubject(CLOCK_SUBJECTS[1]);
      ensureFont(CLOCK_STYLES[0].family);
    },

    paint(ctx: CanvasRenderingContext2D, W: number, H: number, opts: DepthClockOptions = {}): boolean {
      const subDef = CLOCK_SUBJECTS.find((s) => s.id === opts.subjectId) || CLOCK_SUBJECTS[0];
      const stDef = CLOCK_STYLES.find((s) => s.id === opts.styleId) || CLOCK_STYLES[0];
      const mode: DepthLayerMode = opts.mode || 'fit';
      const color = opts.color || subDef.defaultColor;
      const wpBlur = Math.max(0, opts.wpBlur ?? 0);

      ensureFont(stDef.family);
      const entry = ensureSubject(subDef);

      ctx.clearRect(0, 0, W, H);

      // If this subject is a captured real setup and bgBlur is 0 (and not forced front/custom), show the authentic setup capture cleanly,
      // otherwise composite the wallpaper with custom depth clock overlay!
      const useCapturedSetup = Boolean(entry.setupShot && entry.setupShot.complete && entry.setupShot.naturalWidth > 0 && wpBlur === 0 && !opts.styleId && !opts.color);
      if (useCapturedSetup && entry.setupShot) {
        drawCover(ctx, entry.setupShot, W, H, 0);
        return true;
      }

      if (entry.bg.complete && entry.bg.naturalWidth > 0) {
        drawCover(ctx, entry.bg, W, H, wpBlur);
      } else {
        ctx.fillStyle = subDef.isLightBg ? '#E9E1C8' : '#101218';
        ctx.fillRect(0, 0, W, H);
        return false;
      }

      // Compute clock geometry
      const now = new Date();
      const two = (n: number) => String(n).padStart(2, '0');
      const hh = two(now.getHours() % 12 || 12);
      const mm = two(now.getMinutes());
      const timeStr = `${hh}:${mm}`;
      const dateStr = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;

      const share = 0.84;
      const heightShare = mode === 'fit' ? 0.40 : mode === 'behind' ? 0.36 : 0.24;
      const boxH = H * heightShare;

      ctx.save();
      ctx.font = `100px '${stDef.family}', sans-serif`;
      ctx.textBaseline = 'alphabetic';
      const rawWidths = timeStr.split('').map((ch) => ctx.measureText(ch).width);
      const gap = 6;
      const sum = rawWidths.reduce((a, b) => a + b, 0) + gap * 4;
      const F = (100 * W * share) / Math.max(1, sum);
      const k = F / 100;
      ctx.font = `${F}px '${stDef.family}', sans-serif`;
      const gh = ctx.measureText('0').actualBoundingBoxAscent || F * 0.7;
      const ws = rawWidths.map((w) => w * k);
      const totalW = sum * k;
      let cx = (W - totalW) / 2;
      const xs = ws.map((w) => {
        const at = cx;
        cx += w + gap * k;
        return at;
      });
      ctx.restore();

      const defaultY = mode === 'behind' ? 28 : mode === 'fit' ? 16 : 21;
      const clockYNorm = (opts.clockY ?? defaultY) / 100;
      let clockTop = H * clockYNorm;
      if (mode === 'behind' && opts.clockY === undefined && entry.mask) {
        const markTop = subjectTop(entry.mask, W, H, xs[0], xs[4] + ws[4], H * 0.24);
        clockTop = Math.max(H * 0.10, Math.min(H * 0.62, markTop - boxH * 0.52));
      }

      const fullStretch = Math.max(0.45, boxH / Math.max(1, gh));
      const stretches = timeStr.split('').map((_, i) => {
        if (i === 2) return 1;
        if (mode !== 'fit' || !entry.mask) return fullStretch;
        const bottom = subjectTop(entry.mask, W, H, xs[i] + ws[i] * 0.08, xs[i] + ws[i] * 0.92, clockTop + gh * 0.45) - Math.round(H * 0.012);
        return Math.max(Math.min(1, fullStretch), Math.min(fullStretch, (bottom - clockTop) / Math.max(1, gh)));
      });

      // Date above digits
      const isOutline = 'outline' in stDef && stDef.outline;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.94;
      ctx.font = isOutline
        ? `${Math.round(W * 0.056)}px '${stDef.family}', system-ui, sans-serif`
        : `700 ${Math.round(W * 0.04)}px 'Geist', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.shadowColor = isOutline ? 'transparent' : 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 10;
      ctx.fillText(dateStr, W / 2, Math.max(78, clockTop - 18));
      ctx.restore();

      // Digits (with optional outline ring compositing for Brush style)
      const glow = stDef.family === 'Clock Monoton';
      const layers = isOutline ? ensureLayers(W, H) : null;
      const g = layers ? layers.gctx : ctx;
      if (layers) layers.gctx.clearRect(0, 0, W, H);

      g.save();
      g.font = `${F}px '${stDef.family}', sans-serif`;
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillStyle = isOutline ? '#000' : color;
      if (!isOutline) {
        g.shadowColor = glow ? color : 'rgba(0,0,0,0.32)';
        g.shadowBlur = glow ? 24 : 16;
        g.shadowOffsetY = glow ? 0 : 4;
      }
      timeStr.split('').forEach((ch, i) => {
        g.save();
        if (i === 2) {
          g.translate(xs[i], clockTop + ((Math.min(stretches[1], stretches[3]) - 1) * gh) / 2);
        } else {
          g.translate(xs[i], clockTop);
          g.scale(1, stretches[i]);
        }
        g.fillText(ch, 0, gh);
        g.restore();
      });
      g.restore();

      if (layers && isOutline) {
        const d = Math.max(3, F * 0.036);
        const { gctx, rctx } = layers;
        rctx.clearRect(0, 0, W, H);
        rctx.globalCompositeOperation = 'source-over';
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          rctx.drawImage(glyphLayer!, Math.cos(a) * d, Math.sin(a) * d);
        }
        rctx.globalCompositeOperation = 'source-in';
        rctx.fillStyle = color;
        rctx.fillRect(0, 0, W, H);
        rctx.globalCompositeOperation = 'destination-out';
        rctx.drawImage(glyphLayer!, 0, 0);

        gctx.globalCompositeOperation = 'source-in';
        gctx.fillStyle = subDef.isLightBg ? 'rgba(255, 252, 240, 0.24)' : 'rgba(255, 255, 255, 0.14)';
        gctx.fillRect(0, 0, W, H);
        gctx.globalCompositeOperation = 'source-over';
        rctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(glyphLayer!, 0, 0);
        ctx.drawImage(ringLayer!, 0, 0);
      }

      // Foreground cutout layer (remains unblurred even when wpBlur > 0 -> "Background only soft edges")
      if (mode !== 'front' && entry.fg && entry.fg.complete && entry.fg.naturalWidth > 0) {
        drawCover(ctx, entry.fg, W, H, 0);
      }

      // Authentic status bar + frosted dock pill
      const ink = subDef.isLightBg && mode !== 'front' ? 'rgba(32,31,28,0.84)' : 'rgba(245,244,240,0.88)';
      ctx.save();
      ctx.fillStyle = ink;
      ctx.font = `600 ${Math.round(W * 0.034)}px 'Geist', system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeStr, Math.round(W * 0.062), Math.round(H * 0.038));
      ctx.fillRect(W - Math.round(W * 0.11), Math.round(H * 0.032), Math.round(W * 0.048), Math.round(H * 0.011));

      ctx.fillStyle = subDef.isLightBg ? 'rgba(255,255,255,0.42)' : 'rgba(18,20,28,0.52)';
      ctx.strokeStyle = subDef.isLightBg ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(Math.round(W * 0.07), H - Math.round(H * 0.105), W - Math.round(W * 0.14), Math.round(H * 0.052), 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = subDef.isLightBg ? 'rgba(32,31,28,0.68)' : 'rgba(255,255,255,0.68)';
      ctx.font = `400 ${Math.round(W * 0.033)}px 'Geist', system-ui, sans-serif`;
      ctx.fillText('Search apps, contacts…', Math.round(W * 0.145), H - Math.round(H * 0.079));
      ctx.restore();

      return true;
    },
  };
}
