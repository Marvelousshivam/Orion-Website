import { getFestivalSpec, resolveAutoFestival, type FestivalId, type ParticleMode } from '../data/festivals';

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'bokeh' | 'sprite' | 'dot';
  rot: number;
  spin: number;
  alpha: number;
  phase: number;
  stuckLeft: number;
  color: string;
}

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  trail: { x: number; y: number }[];
  palette: string[];
  color: string;
}

interface Ledge {
  left: number;
  right: number;
  top: number;
}

function buildCrystalSprite(stroke: string, lineW: number): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  g.strokeStyle = stroke;
  g.lineWidth = lineW * 2;
  g.lineCap = 'round';
  const r = 13;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r, 0);
    g.stroke();
    g.rotate(Math.PI / 3);
  }
  return c;
}

function buildStarSprite(fill: string): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, -13);
  g.lineTo(2.8, -2.8);
  g.lineTo(13, 0);
  g.lineTo(2.8, 2.8);
  g.lineTo(0, 13);
  g.lineTo(-2.8, 2.8);
  g.lineTo(-13, 0);
  g.lineTo(-2.8, -2.8);
  g.closePath();
  g.fill();
  return c;
}

function buildCrescentSprite(fill: string): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, 11, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(5, -2.5, 9.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

function buildLanternSprite(top: string, glow: string): HTMLCanvasElement {
  const s = 36;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  const rad = g.createRadialGradient(18, 19, 2, 18, 18, 16);
  rad.addColorStop(0, glow);
  rad.addColorStop(0.55, top);
  rad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, s, s);
  g.fillStyle = top;
  g.beginPath();
  g.roundRect(10, 7, 16, 20, 4);
  g.fill();
  g.fillStyle = glow;
  g.beginPath();
  g.arc(18, 23, 3.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

function buildPetalSprite(fill: string): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d')!;
  g.translate(s / 2, s / 2);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(-10, 0);
  g.bezierCurveTo(-4, -8, 6, -6, 11, 0);
  g.bezierCurveTo(6, 7, -4, 6, -10, 0);
  g.fill();
  return c;
}

export function initSnowEngine(container: HTMLElement, canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFestive = () =>
    root.getAttribute('data-skin') === 'velvet' && !root.hasAttribute('data-accent');
  const isLight = () => root.getAttribute('data-theme') === 'light';
  const activeFestivalId = (): FestivalId => {
    const attr = root.getAttribute('data-festival') as FestivalId | null;
    if (attr) return getFestivalSpec(attr).id;
    return resolveAutoFestival();
  };

  let vw = window.innerWidth || 1440;
  let vh = window.innerHeight || 860;
  const maxDpr = (window as unknown as { __orionPerf?: { lite?: boolean } }).__orionPerf?.lite ? 1 : 1.5;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  const ledgeEls = Array.from(
    document.querySelectorAll<HTMLElement>('.btn-primary, .nav-get, .gesture-chip, .clock-card, .vault-unified, .yours-strip')
  );
  let ledges: Ledge[] = [];
  let ledgesDirty = true;
  let lastLedgeScan = 0;

  function resize() {
    vw = window.innerWidth || 1440;
    vh = window.innerHeight || 860;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ledgesDirty = true;
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener(
    'scroll',
    () => {
      ledgesDirty = true;
    },
    { passive: true }
  );

  // Pre-bake 32x32 sprites once
  const crystalDark = buildCrystalSprite('rgba(247, 250, 255, 0.94)', 1.2);
  const crystalLight = buildCrystalSprite('rgba(98, 134, 174, 0.78)', 1.35);
  const starGold = buildStarSprite('#FBBF24');
  const starDark = buildStarSprite('#059669');
  const crescentGold = buildCrescentSprite('#FBBF24');
  const lanternWarm = buildLanternSprite('#FB923C', '#FEF08A');
  const petalRose = buildPetalSprite('#FB7185');
  const petalGold = buildPetalSprite('#FDE047');

  let flakes: Flake[] = [];
  const rockets: FireworkRocket[] = [];
  const bursts: Burst[] = [];
  let lastConfiguredFestival: FestivalId | null = null;
  let nextFireworkAt = 0;

  function populateAmbient(festId: FestivalId) {
    lastConfiguredFestival = festId;
    const spec = getFestivalSpec(festId);
    const mode: ParticleMode = spec.particleMode;
    flakes = [];
    rockets.length = 0;

    // Zero floating dots over reading copy for Fireworks, Holi Splashes, and Tricolor
    if (mode === 'fireworks' || mode === 'edge-splashes' || mode === 'clean-tricolor') {
      nextFireworkAt = performance.now() + 550;
      return;
    }

    const palette = spec.moteColors;
    const mobile = vw < 640;
    let total = 0;
    if (mode === 'ambient-snow') total = mobile ? 42 : 76;
    else if (mode === 'minimal-stars') total = mobile ? 10 : 16;
    else if (mode === 'sky-lanterns') total = mobile ? 9 : 14;
    else if (mode === 'petals') total = mobile ? 14 : 22;

    const dir = spec.direction === 'up' ? -1 : 1;

    flakes = Array.from({ length: total }, (_, i) => {
      const color = palette[i % palette.length];
      let kind: Flake['kind'] = 'sprite';
      if (mode === 'ambient-snow') {
        const roll = i % 10;
        kind = roll < 2 ? 'bokeh' : roll < 5 ? 'sprite' : 'dot';
      }

      const speed =
        mode === 'sky-lanterns'
          ? 20 + Math.random() * 18
          : mode === 'minimal-stars'
            ? 8 + Math.random() * 10
            : mode === 'petals'
              ? 24 + Math.random() * 20
              : kind === 'bokeh'
                ? 20 + Math.random() * 16
                : 32 + Math.random() * 34;

      const r =
        mode === 'sky-lanterns'
          ? 12 + Math.random() * 8
          : mode === 'minimal-stars'
            ? 6 + Math.random() * 5
            : mode === 'petals'
              ? 7 + Math.random() * 4
              : kind === 'bokeh'
                ? 4.5 + Math.random() * 4.5
                : kind === 'sprite'
                  ? 5 + Math.random() * 4
                  : 1.8 + Math.random() * 2.1;

      return {
        x: Math.random() * vw,
        y: Math.random() * vh,
        vx: (Math.random() - 0.5) * (mode === 'petals' ? 18 : 10),
        vy: speed * dir,
        r,
        kind,
        rot: Math.random() * Math.PI * 2,
        spin: mode === 'sky-lanterns' ? 0 : (Math.random() - 0.5) * 0.9,
        alpha:
          mode === 'sky-lanterns'
            ? 0.65 + Math.random() * 0.25
            : kind === 'bokeh'
              ? 0.16 + Math.random() * 0.16
              : 0.52 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        stuckLeft: 0,
        color,
      };
    });
  }

  populateAmbient(activeFestivalId());

  function scanLedges(now: number) {
    if (!ledgesDirty || now - lastLedgeScan < 240) return;
    ledgesDirty = false;
    lastLedgeScan = now;
    const next: Ledge[] = [];
    for (let i = 0; i < ledgeEls.length; i++) {
      const r = ledgeEls[i].getBoundingClientRect();
      if (r.width > 16 && r.top > 40 && r.top < vh - 20) {
        next.push({ left: r.left + 8, right: r.right - 8, top: r.top });
      }
    }
    ledges = next;
  }

  function spawnFireworkShell(cx: number, cy: number, festId: FestivalId, rays = 36) {
    const spec = getFestivalSpec(festId);
    const pal = spec.moteColors;
    const isLightBg = isLight();
    const primary = isLightBg && festId === 'newyear' ? '#B58109' : pal[Math.floor(Math.random() * pal.length)];
    const secondary = pal[(pal.indexOf(primary) + 1) % pal.length];

    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      const isOuter = i % 2 === 0;
      const spd = isOuter ? 120 + Math.random() * 75 : 65 + Math.random() * 45;
      let col = isOuter ? primary : secondary;
      if (isLightBg && (col === '#F8FAFC' || col === '#FFF3B0')) col = '#D97706';
      bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: isOuter ? 2.1 : 1.6,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.45,
        gravity: 88,
        drag: 0.94,
        color: col,
        trail: [],
      });
    }
  }

  function launchRocket(targetX?: number, targetY?: number) {
    if (!isFestive() || reduced || rockets.length >= 4) return;
    const festId = activeFestivalId();
    const spec = getFestivalSpec(festId);
    const tx = targetX ?? vw * (0.14 + Math.random() * 0.72);
    const ty = targetY ?? vh * (0.16 + Math.random() * 0.28);
    const sx = tx + (Math.random() - 0.5) * 140;
    const sy = Math.min(vh + 10, ty + vh * 0.55);
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 520 + Math.random() * 120;
    rockets.push({
      x: sx,
      y: sy,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetY: ty,
      trail: [],
      palette: spec.moteColors,
      color: festId === 'newyear' ? '#F5D061' : '#FFD166',
    });
  }

  function spawnBurst(x: number, y: number, n = 18) {
    if (!isFestive() || reduced) return;
    const festId = activeFestivalId();
    const spec = getFestivalSpec(festId);

    if (spec.particleMode === 'fireworks') {
      spawnFireworkShell(x, y, festId, Math.max(24, n + 10));
      return;
    }

    const palette = spec.moteColors;
    const isHoli = spec.particleMode === 'edge-splashes';
    const count = isHoli ? Math.max(22, n + 6) : festId === 'freedom' ? Math.min(12, n) : n;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isHoli ? 70 : 40) + Math.random() * (isHoli ? 185 : 135);
      let col = palette[i % palette.length];
      if (isLight() && col === '#FFFFFF') col = '#0A3D91';
      bursts.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        r: isHoli ? 2.8 + Math.random() * 5.2 : 1.6 + Math.random() * 2.4,
        life: 0,
        maxLife: isHoli ? 0.65 + Math.random() * 0.45 : 0.45 + Math.random() * 0.4,
        gravity: isHoli ? 160 : 210,
        drag: 0.96,
        color: col,
        trail: [],
      });
    }
  }

  let mx = -9999;
  let my = -9999;
  let lastMx = -9999;
  let globalWind = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (lastMx > -1000) {
        globalWind = Math.max(-90, Math.min(90, globalWind + (mx - lastMx) * 0.25));
      }
      lastMx = mx;
    },
    { passive: true }
  );

  document.addEventListener(
    'pointerenter',
    (e) => {
      if (!isFestive()) return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('.btn-primary, .nav-get');
      if (btn) {
        const r = btn.getBoundingClientRect();
        spawnBurst(r.left + r.width * (0.25 + Math.random() * 0.5), r.top + 2, 16);
      }
    },
    true
  );

  window.addEventListener('pointerdown', (e) => {
    if (!isFestive()) return;
    const festId = activeFestivalId();
    const spec = getFestivalSpec(festId);
    if (spec.particleMode === 'fireworks') {
      spawnFireworkShell(e.clientX, e.clientY, festId, 34);
    } else {
      spawnBurst(e.clientX, e.clientY, 16);
    }
  });

  const handleBurstEvent = (e: Event) => {
    const d = (e as CustomEvent<{ x: number; y: number; count?: number }>).detail;
    if (!d) return;
    const festId = activeFestivalId();
    if (getFestivalSpec(festId).particleMode === 'fireworks') {
      spawnFireworkShell(d.x, d.y, festId, 34);
    } else {
      spawnBurst(d.x, d.y, d.count ?? 20);
    }
  };
  window.addEventListener('orion:snow-burst', handleBurstEvent);
  window.addEventListener('orion:festive-burst', handleBurstEvent);

  let rafId = 0;
  let lastT = performance.now();

  function frame(now: number) {
    rafId = 0;
    if (!isFestive()) return;

    const festId = activeFestivalId();
    if (festId !== lastConfiguredFestival) {
      populateAmbient(festId);
    }

    const spec = getFestivalSpec(festId);
    const mode = spec.particleMode;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const lightMode = isLight();
    const canSettle = mode === 'ambient-snow' || mode === 'petals';

    if (canSettle) scanLedges(now);
    globalWind *= Math.pow(0.15, dt);

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, vw, vh);

    // Scheduled calm sky firework rockets ONLY for Diwali & New Year
    if (mode === 'fireworks' && now >= nextFireworkAt) {
      launchRocket();
      nextFireworkAt = now + (festId === 'newyear' ? 1950 : 2350) + Math.random() * 1400;
    }

    // Update & render ascending rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 8) r.trail.shift();
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      ctx!.strokeStyle = lightMode && festId === 'newyear' ? '#B58109' : r.color;
      ctx!.lineWidth = 2;
      ctx!.beginPath();
      for (let t = 0; t < r.trail.length; t++) {
        const pt = r.trail[t];
        if (t === 0) ctx!.moveTo(pt.x, pt.y);
        else ctx!.lineTo(pt.x, pt.y);
      }
      ctx!.lineTo(r.x, r.y);
      ctx!.stroke();

      if (r.y <= r.targetY) {
        spawnFireworkShell(r.x, r.y, festId, festId === 'newyear' ? 40 : 34);
        rockets.splice(i, 1);
      }
    }

    const spriteForFlake = (fIdx: number): HTMLCanvasElement => {
      if (mode === 'ambient-snow') return lightMode ? crystalLight : crystalDark;
      if (mode === 'sky-lanterns') return lanternWarm;
      if (mode === 'minimal-stars') return fIdx % 3 === 0 ? crescentGold : lightMode ? starDark : starGold;
      if (mode === 'petals') return fIdx % 3 === 0 ? petalGold : petalRose;
      return lightMode ? starDark : starGold;
    };

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      if (f.stuckLeft > 0) {
        f.stuckLeft -= dt;
      } else {
        const sway = Math.sin(now * 0.0014 + f.phase) * 12;
        let forceX = globalWind * 0.42 + sway;
        let forceY = 0;
        const dx = f.x - mx;
        const dy = f.y - my;
        const distSq = dx * dx + dy * dy;
        if (distSq < 12100 && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const push = ((110 - dist) / 110) * 165;
          forceX += (dx / dist) * push;
          forceY += (dy / dist) * push * 0.6;
        }
        f.x += (f.vx + forceX) * dt;
        f.y += (f.vy + forceY) * dt;
        f.rot += f.spin * dt;

        if (canSettle && f.kind !== 'bokeh' && ledges.length > 0 && Math.random() < 0.34) {
          for (let j = 0; j < ledges.length; j++) {
            const L = ledges[j];
            if (f.x >= L.left && f.x <= L.right && Math.abs(f.y - L.top) < 3.2) {
              f.y = L.top - 1;
              f.stuckLeft = 0.65 + Math.random() * 0.85;
              break;
            }
          }
        }
      }

      if (spec.direction === 'down' && f.y > vh + 24) {
        f.y = -18;
        f.x = Math.random() * vw;
        f.stuckLeft = 0;
      } else if (spec.direction === 'up' && f.y < -32) {
        f.y = vh + 22;
        f.x = Math.random() * vw;
        f.stuckLeft = 0;
      }
      if (f.x > vw + 20) f.x = -16;
      else if (f.x < -20) f.x = vw + 16;

      const flicker =
        mode === 'minimal-stars' || mode === 'sky-lanterns'
          ? 0.72 + 0.28 * Math.sin(now * 0.004 + f.phase * 2)
          : 1;
      ctx!.globalAlpha = (f.stuckLeft > 0 ? Math.min(1, f.alpha + 0.32) : f.alpha) * flicker;

      if (f.kind === 'sprite') {
        const cos = Math.cos(f.rot) * dpr;
        const sin = Math.sin(f.rot) * dpr;
        ctx!.setTransform(cos, sin, -sin, cos, f.x * dpr, f.y * dpr);
        ctx!.drawImage(spriteForFlake(i), -f.r, -f.r, f.r * 2, f.r * 2);
        ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx!.fillStyle = mode === 'ambient-snow' ? (lightMode ? '#FFFFFF' : '#F4F8FF') : f.color;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
        if (mode === 'ambient-snow' && lightMode && f.kind === 'dot') {
          ctx!.strokeStyle = 'rgba(110, 146, 184, 0.55)';
          ctx!.lineWidth = 0.8;
          ctx!.stroke();
        }
      }
    }

    // Active click / CTA bursts & firework shell sparks (with smooth tails!)
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        bursts.splice(i, 1);
        continue;
      }
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > (mode === 'fireworks' ? 6 : 2)) b.trail.shift();

      const damp = Math.pow(b.drag, dt * 60);
      b.vx *= damp;
      b.vy = b.vy * damp + b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const fade = Math.max(0, 1 - b.life / b.maxLife);
      ctx!.globalAlpha = fade * 0.92;
      const drawCol = lightMode && b.color === '#F7FAFF' ? '#7BA3CC' : b.color;

      if (mode === 'fireworks' && b.trail.length > 1) {
        ctx!.strokeStyle = drawCol;
        ctx!.lineWidth = Math.max(1, b.r * 0.85 * fade);
        ctx!.beginPath();
        for (let t = 0; t < b.trail.length; t++) {
          const pt = b.trail[t];
          if (t === 0) ctx!.moveTo(pt.x, pt.y);
          else ctx!.lineTo(pt.x, pt.y);
        }
        ctx!.lineTo(b.x, b.y);
        ctx!.stroke();
      } else {
        ctx!.fillStyle = drawCol;
        ctx!.beginPath();
        ctx!.arc(b.x, b.y, b.r * (0.4 + 0.6 * fade), 0, Math.PI * 2);
        ctx!.fill();
      }
    }
    ctx!.globalAlpha = 1;

    if (!reduced && !document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function syncLoop() {
    const active = isFestive();
    container.classList.toggle('is-active', active);
    if (active && !reduced) {
      const fid = activeFestivalId();
      if (fid !== lastConfiguredFestival) populateAmbient(fid);
      if (!rafId) {
        lastT = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ctx!.clearRect(0, 0, vw, vh);
    }
  }

  syncLoop();

  const mo = new MutationObserver(syncLoop);
  mo.observe(root, {
    attributes: true,
    attributeFilter: ['data-skin', 'data-festival', 'data-accent', 'data-theme'],
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden) {
      syncLoop();
    }
  });
}
